import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import app from '../src/app';
import Otp from '../src/models/Otp';
import User from '../src/models/User';
import { sanitizeForLog } from '../src/utils/logger';

const sendMail = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

const validUser = {
	name: 'Test User',
	email: 'test@student.nitw.ac.in',
	password: 'Password1',
	rollNo: '22MCF1R01',
	pg: { cgpa: 8.5, percentage: 80 },
	ug: { cgpa: 7.0, percentage: 70 },
	hsc: { cgpa: 8.0, percentage: 85 },
	ssc: { cgpa: 9.0, percentage: 90 },
	totalGapInAcademics: 0,
	backlogs: 0
};

describe('POST /auth/signup', () => {
	it('should create a new student user', async () => {
		const res = await request(app).post('/auth/signup').send(validUser);

		expect(res.status).toBe(201);
		expect(res.body.messages).toBeDefined();

		const user = await User.findOne({ email: validUser.email });
		expect(user).not.toBeNull();
		expect(user!.role).toBe('student');
		expect(user!.batch).toBe(2025);
	});

	it('should prevent privilege escalation - role field ignored', async () => {
		const res = await request(app)
			.post('/auth/signup')
			.send({ ...validUser, role: 'admin' });

		expect(res.status).toBe(201);

		const user = await User.findOne({ email: validUser.email });
		expect(user).not.toBeNull();
		expect(user!.role).toBe('student');
	});

	it('should prevent privilege escalation - isVerified field ignored', async () => {
		const res = await request(app)
			.post('/auth/signup')
			.send({ ...validUser, isVerified: true });

		expect(res.status).toBe(201);

		const user = await User.findOne({ email: validUser.email });
		expect(user!.isVerified).toBe(false);
	});

	it('should reject duplicate email', async () => {
		await request(app).post('/auth/signup').send(validUser);
		const res = await request(app).post('/auth/signup').send(validUser);

		expect(res.status).toBe(400);
		expect(res.body.errors).toBeDefined();
	});

	it('should reject a second address in front of the NITW one', async () => {
		const res = await request(app)
			.post('/auth/signup')
			.send({ ...validUser, email: 'outsider@example.com,test@student.nitw.ac.in' });

		expect(res.status).toBe(400);
		expect(await User.countDocuments()).toBe(0);
	});

	it('should hash the password', async () => {
		await request(app).post('/auth/signup').send(validUser);

		const user = await User.findOne({ email: validUser.email });
		expect(user!.password).not.toBe(validUser.password);
		const isMatch = await bcrypt.compare(validUser.password, user!.password);
		expect(isMatch).toBe(true);
	});

	it('should calculate batch from rollNo', async () => {
		await request(app).post('/auth/signup').send(validUser);

		const user = await User.findOne({ email: validUser.email });
		// rollNo starts with 22 → admissionYear = 2022, batch = 2022 + 3 = 2025
		expect(user!.batch).toBe(2025);
	});
});

describe('POST /auth/login', () => {
	it('should login with valid credentials', async () => {
		// Create and verify user first
		await request(app).post('/auth/signup').send(validUser);
		await User.updateOne({ email: validUser.email }, { isVerified: true });

		const res = await request(app).post('/auth/login').send({ email: validUser.email, password: validUser.password });

		expect(res.status).toBe(200);
		expect(res.body.data.token).toBeDefined();

		// Verify JWT payload only has id and role
		const decoded = jwt.verify(res.body.data.token, process.env.JWT_SECRET!) as any;
		expect(decoded.id).toBeDefined();
		expect(decoded.role).toBe('student');
		expect(decoded.email).toBeUndefined();
		expect(decoded.password).toBeUndefined();
	});

	it('should reject unverified user', async () => {
		await request(app).post('/auth/signup').send(validUser);

		const res = await request(app).post('/auth/login').send({ email: validUser.email, password: validUser.password });

		expect(res.status).toBe(401);
	});

	it('should reject wrong password', async () => {
		await request(app).post('/auth/signup').send(validUser);
		await User.updateOne({ email: validUser.email }, { isVerified: true });

		const res = await request(app).post('/auth/login').send({ email: validUser.email, password: 'WrongPass1' });

		expect(res.status).toBe(401);
	});

	it('should reject non-NITW email', async () => {
		const res = await request(app).post('/auth/login').send({ email: 'test@gmail.com', password: 'Password1' });

		expect(res.status).toBe(400);
	});

	it('should answer an unknown email exactly like a wrong password', async () => {
		await request(app).post('/auth/signup').send(validUser);
		await User.updateOne({ email: validUser.email }, { isVerified: true });

		const unknown = await request(app).post('/auth/login').send({ email: 'nobody@student.nitw.ac.in', password: 'Password1' });
		const wrong = await request(app).post('/auth/login').send({ email: validUser.email, password: 'WrongPass1' });

		expect(unknown.status).toBe(401);
		expect(unknown.body).toEqual(wrong.body);
	});

	it('should not reveal verification status without the right password', async () => {
		await request(app).post('/auth/signup').send(validUser);

		const res = await request(app).post('/auth/login').send({ email: validUser.email, password: 'WrongPass1' });

		expect(res.status).toBe(401);
		expect(res.body.errors).toEqual(['Invalid email or password']);
	});
});

describe('OTP endpoints do not enumerate accounts', () => {
	it('verify-email answers 200 for an unknown email without creating an OTP', async () => {
		const res = await request(app).post('/auth/verify-email').send({ email: 'nobody@student.nitw.ac.in' });

		expect(res.status).toBe(200);
		expect(await Otp.countDocuments()).toBe(0);
	});

	it('verify-otp and reset-password treat an unknown email as "no OTP"', async () => {
		const verify = await request(app).post('/auth/verify-otp').send({ email: 'nobody@student.nitw.ac.in', otp: '123456' });
		const reset = await request(app)
			.post('/auth/reset-password')
			.send({ email: 'nobody@student.nitw.ac.in', otp: '123456', newPassword: 'NewPass1' });

		expect(verify.status).toBe(400);
		expect(reset.status).toBe(400);
		expect(verify.body.errors).toEqual(reset.body.errors);
	});

	it('verify-email answers a registered email like an unknown one, also when the mail cannot be sent', async () => {
		await request(app).post('/auth/signup').send(validUser);
		sendMail.mockRejectedValueOnce(new Error('SMTP down'));

		const registered = await request(app).post('/auth/verify-email').send({ email: validUser.email });
		const unknown = await request(app).post('/auth/verify-email').send({ email: 'nobody@student.nitw.ac.in' });

		expect(registered.status).toBe(200);
		expect(registered.body).toEqual(unknown.body);
		await vi.waitFor(() => expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: validUser.email })));
	});

	it('verify-otp answers a wrong code like an unknown email', async () => {
		await new Otp({ email: validUser.email, otp: await bcrypt.hash('123456', 4) }).save();

		const wrong = await request(app).post('/auth/verify-otp').send({ email: validUser.email, otp: '654321' });
		const unknown = await request(app).post('/auth/verify-otp').send({ email: 'nobody@student.nitw.ac.in', otp: '654321' });

		expect(wrong.status).toBe(unknown.status);
		expect(wrong.body).toEqual(unknown.body);
	});
});

describe('Password reset', () => {
	it('sets the new password with the emailed OTP and ends the sessions from before', async () => {
		await request(app).post('/auth/signup').send(validUser);
		const user = await User.findOneAndUpdate({ email: validUser.email }, { isVerified: true });
		const iat = Math.floor(Date.now() / 1000) - 60;
		const oldToken = jwt.sign({ id: user!._id, role: 'student', iat }, process.env.JWT_SECRET!, { expiresIn: '7d' });
		sendMail.mockClear();
		await request(app).post('/auth/verify-email').send({ email: validUser.email });
		await vi.waitFor(() => expect(sendMail).toHaveBeenCalledOnce());
		const otp = /OTP is: (\S+)/.exec(sendMail.mock.calls[0][0].text)![1];
		expect(otp).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
		const typed = ` ${otp.toLowerCase()} `;

		const before = await request(app).get('/token-check').set('Authorization', `Bearer ${oldToken}`);
		const wrong = await request(app).post('/auth/verify-otp').send({ email: validUser.email, otp: 'WRONG234' });
		const verify = await request(app).post('/auth/verify-otp').send({ email: validUser.email, otp: typed });
		const reset = await request(app).post('/auth/reset-password').send({ email: validUser.email, otp: typed, newPassword: 'NewPass1' });
		const after = await request(app).get('/token-check').set('Authorization', `Bearer ${oldToken}`);

		expect([before.status, wrong.status, verify.status, reset.status, after.status]).toEqual([200, 400, 200, 200, 401]);

		const login = await request(app).post('/auth/login').send({ email: validUser.email, password: 'NewPass1' });
		const fresh = await request(app).get('/token-check').set('Authorization', `Bearer ${login.body.data.token}`);
		expect(fresh.status).toBe(200);
	});

	it('stops accepting an OTP after five wrong codes', async () => {
		await new Otp({ email: validUser.email, otp: await bcrypt.hash('123456', 4) }).save();
		for (let i = 0; i < 5; i++) await request(app).post('/auth/verify-otp').send({ email: validUser.email, otp: '000000' });

		const res = await request(app).post('/auth/verify-otp').send({ email: validUser.email, otp: '123456' });

		expect(res.status).toBe(400);
	});
});

describe('sanitizeForLog', () => {
	it('strips CR and LF so a value cannot forge a log line', () => {
		expect(sanitizeForLog('evil@student.nitw.ac.in\r\n2026-01-01 [INFO] User logged in: admin')).not.toMatch(/[\r\n]/);
	});
});

describe('Authentication middleware', () => {
	it('should reject request without token', async () => {
		const res = await request(app).get('/companies/view');

		expect(res.status).toBe(401);
	});

	it('should reject request with invalid token', async () => {
		const res = await request(app).get('/companies/view').set('Authorization', 'Bearer invalidtoken');

		expect(res.status).toBe(401);
	});

	it('should reject expired token', async () => {
		const expiredToken = jwt.sign({ id: 'fakeid', role: 'student' }, process.env.JWT_SECRET!, { expiresIn: '-1s' });

		const res = await request(app).get('/companies/view').set('Authorization', `Bearer ${expiredToken}`);

		expect(res.status).toBe(401);
	});
});

describe('404 handler', () => {
	it('should return 404 for unknown routes', async () => {
		const res = await request(app).get('/nonexistent-route');

		expect(res.status).toBe(404);
		expect(res.body.errors).toContain('Route not found');
	});
});
