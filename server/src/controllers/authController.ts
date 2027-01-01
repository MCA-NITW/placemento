import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import Otp from '../models/Otp';
import User from '../models/User';
import logger, { sanitizeForLog } from '../utils/logger';
import validateUser from '../utils/validateUser';

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{6,}$/;

const INVALID_CREDENTIALS = 'Invalid email or password';
const OTP_SENT = 'If an account exists for this email, an OTP has been sent to it';
// Compared against when the email is unknown, so both paths cost one bcrypt check
const DUMMY_HASH = bcrypt.hashSync('placemento-no-such-user', 10);

// Coerce request body fields to primitive strings before they flow into
// Mongoose queries. Blocks NoSQL operator-injection payloads like
// { email: { $gt: "" } } that would otherwise bypass User.findOne / etc.
const toSafeString = (value: unknown): string => (value === undefined || value === null ? '' : String(value));

const transporter = nodemailer.createTransport({
	service: 'gmail',
	auth: {
		user: process.env.EMAIL_ID,
		pass: process.env.EMAIL_PASSWORD
	},
	secure: true
});

export const postSignup = async (req: Request, res: Response): Promise<void> => {
	try {
		const name = toSafeString(req.body.name).trim();
		const email = toSafeString(req.body.email).trim().toLowerCase();
		const password = toSafeString(req.body.password);
		const rollNo = toSafeString(req.body.rollNo).trim();
		const { pg, ug, hsc, ssc, totalGapInAcademics, backlogs } = req.body;
		const user: Record<string, unknown> = {
			name,
			email,
			password,
			rollNo,
			pg,
			ug,
			hsc,
			ssc,
			totalGapInAcademics,
			backlogs
		};

		const validationError = validateUser(user);
		if (validationError.length > 0) {
			res.status(400).json({ errors: validationError });
			return;
		}

		const admissionYear = 2000 + Number.parseInt(rollNo.slice(0, 2), 10);
		user.batch = admissionYear + 3;

		const existingUser = await User.findOne({ $or: [{ email }, { rollNo }] });
		if (existingUser) {
			logger.warn(`Duplicate signup attempt: ${sanitizeForLog(email)}`);
			res.status(400).json({ errors: ['User with the same email or roll number already exists'] });
			return;
		}

		const hashedPassword = await bcrypt.hash(password, Number(process.env.JWT_SALT_ROUNDS));
		user.password = hashedPassword;

		await new User(user).save();
		logger.info(`New user created: ${sanitizeForLog(email)}`);
		res.status(201).json({ messages: ['Account created. Contact admin to verify your account before signing in.'] });
	} catch (error: any) {
		logger.error(`Signup error: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};

export const postLogin = async (req: Request, res: Response): Promise<void> => {
	try {
		const email = toSafeString(req.body.email).trim().toLowerCase();
		const password = toSafeString(req.body.password);

		if (!email || !password) {
			res.status(400).json({ errors: ['Email and password are required'] });
			return;
		}
		if (!email.endsWith('@student.nitw.ac.in')) {
			res.status(400).json({ errors: ['Enter a valid NITW email'] });
			return;
		}

		// Unknown email and wrong password get the same status, message and bcrypt
		// cost, so the endpoint does not reveal which NITW emails are registered.
		// Verification status is only disclosed to someone who knows the password.
		const user = await User.findOne({ email });
		const passwordMatch = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
		if (!user || !passwordMatch) {
			logger.warn(`Failed login attempt: ${sanitizeForLog(email)}`);
			res.status(401).json({ errors: [INVALID_CREDENTIALS] });
			return;
		}
		if (!user.isVerified) {
			res.status(401).json({ errors: ['Account not verified. Please contact admin.'] });
			return;
		}

		const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET!, { expiresIn: '7d' });
		logger.info(`User logged in: ${sanitizeForLog(email)}`);
		res.json({ data: { token }, messages: ['Login successful'] });
	} catch (error: any) {
		logger.error(`Login error: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};

export const postVerifyEmail = async (req: Request, res: Response): Promise<void> => {
	try {
		const email = toSafeString(req.body.email).trim().toLowerCase();

		if (!email) {
			res.status(400).json({ errors: ['Email is required'] });
			return;
		}
		if (!email.endsWith('@student.nitw.ac.in')) {
			res.status(400).json({ errors: ['Enter a valid NITW email'] });
			return;
		}

		// Same response whether or not the account exists (no user enumeration)
		const user = await User.findOne({ email });
		if (!user) {
			res.status(200).json({ messages: [OTP_SENT] });
			return;
		}

		// Delete any existing OTP for this email
		await Otp.deleteMany({ email });

		const otp = crypto.randomInt(100000, 999999);
		// Hash OTP before storing
		const hashedOtp = await bcrypt.hash(String(otp), 8);
		await new Otp({ email, otp: hashedOtp }).save();

		logger.info(`OTP generated for ${sanitizeForLog(email)}`);

		await transporter.sendMail({
			from: `"NITW Placement Portal" <${process.env.EMAIL_ID}>`,
			to: email,
			subject: 'OTP for Verification',
			text: `Your OTP is: ${otp}\n\nUse it to verify your account within 10 minutes.`
		});
		logger.info(`Verification email sent to ${sanitizeForLog(email)}`);
		res.status(200).json({ messages: [OTP_SENT] });
	} catch (error: any) {
		logger.error(`Verify email error: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};

export const postVerifyOTP = async (req: Request, res: Response): Promise<void> => {
	try {
		const email = toSafeString(req.body.email).trim().toLowerCase();
		const otp = toSafeString(req.body.otp);

		if (!email || !otp) {
			res.status(400).json({ errors: ['Email and OTP are required'] });
			return;
		}
		if (!email.endsWith('@student.nitw.ac.in')) {
			res.status(400).json({ errors: ['Enter a valid NITW email'] });
			return;
		}

		// No user lookup: OTPs are only issued to registered emails, so an unknown
		// email gets the same "No OTP" answer as a registered one without a request
		const existingOtp = await Otp.findOne({ email });
		if (!existingOtp) {
			res.status(400).json({ errors: ['No OTP generated. Request a new one.'] });
			return;
		}

		// Check expiry (10 minutes)
		const otpAge = Date.now() - new Date(existingOtp.createdAt).getTime();
		if (otpAge > 600000) {
			await Otp.deleteMany({ email });
			res.status(401).json({ errors: ['OTP expired. Request a new one.'] });
			return;
		}

		// Compare hashed OTP
		const match = await bcrypt.compare(otp, existingOtp.otp);
		if (!match) {
			logger.warn(`Invalid OTP attempt for ${sanitizeForLog(email)}`);
			res.status(401).json({ errors: ['Incorrect OTP'] });
			return;
		}

		// Keep the OTP: the forgot-password flow verifies it here, then sends it
		// again to /reset-password, which consumes it. It still expires after 10 minutes.
		logger.info(`Email verified: ${sanitizeForLog(email)}`);
		res.status(200).json({ messages: ['Email verified successfully'] });
	} catch (error: any) {
		logger.error(`Verify OTP error: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};

export const postResetPassword = async (req: Request, res: Response): Promise<void> => {
	try {
		const email = toSafeString(req.body.email).trim().toLowerCase();
		const otp = toSafeString(req.body.otp);
		const newPassword = toSafeString(req.body.newPassword);

		if (!email || !newPassword) {
			res.status(400).json({ errors: ['Email and new password are required'] });
			return;
		}
		if (!email.endsWith('@student.nitw.ac.in')) {
			res.status(400).json({ errors: ['Enter a valid NITW email'] });
			return;
		}
		// Use centralized password validation regex
		if (!PASSWORD_REGEX.test(newPassword)) {
			res.status(400).json({
				errors: ['Password must be at least 6 characters with one uppercase, one lowercase, and one number']
			});
			return;
		}

		const existing = await Otp.findOne({ email });
		if (!existing) {
			res.status(400).json({ errors: ['No OTP generated. Request a new one.'] });
			return;
		}

		// Check expiry
		const otpAge = Date.now() - new Date(existing.createdAt).getTime();
		if (otpAge > 600000) {
			await Otp.deleteMany({ email });
			res.status(401).json({ errors: ['OTP expired. Request a new one.'] });
			return;
		}

		const match = await bcrypt.compare(otp, existing.otp);
		if (!match) {
			logger.warn(`Invalid OTP in password reset for ${sanitizeForLog(email)}`);
			res.status(401).json({ errors: ['Incorrect OTP'] });
			return;
		}

		// Looked up only after the OTP checks out, so this 404 cannot be used to probe emails
		const user = await User.findOne({ email });
		if (!user) {
			res.status(404).json({ errors: ['User not found'] });
			return;
		}

		user.password = await bcrypt.hash(newPassword, Number(process.env.JWT_SALT_ROUNDS));
		await user.save();
		await Otp.deleteMany({ email });

		logger.info(`Password reset for ${sanitizeForLog(email)}`);
		res.status(200).json({ messages: ['Password reset successfully'] });
	} catch (error: any) {
		logger.error(`Reset password error: ${error.message}`);
		res.status(500).json({ errors: ['Internal server error'] });
	}
};
