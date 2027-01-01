import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app';
import User from '../src/models/User';

const createUser = async (role: string, index: number) => {
	const user = await new User({
		name: `User ${index}`,
		email: `user${index}@student.nitw.ac.in`,
		password: await bcrypt.hash('Password1', 4),
		rollNo: `22MCF1R0${index}`,
		batch: 2025,
		role,
		isVerified: true
	}).save();
	// Issued a minute ago, like the session of someone already signed in
	const token = jwt.sign({ id: user._id, role, iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET!, { expiresIn: '7d' });
	return { id: String(user._id), auth: `Bearer ${token}` };
};

describe('Staff actions on an admin account', () => {
	it('should not let a coordinator delete or unverify an admin', async () => {
		const admin = await createUser('admin', 1);
		const coordinator = await createUser('placementCoordinator', 2);

		const unverify = await request(app).put(`/users/verify/${admin.id}`).set('Authorization', coordinator.auth);
		const remove = await request(app).delete(`/users/delete/${admin.id}`).set('Authorization', coordinator.auth);

		expect([unverify.status, remove.status]).toEqual([403, 403]);
		expect((await User.findById(admin.id))?.isVerified).toBe(true);
	});

	it('should let a coordinator manage students and an admin manage another admin', async () => {
		const admin = await createUser('admin', 1);
		const coordinator = await createUser('placementCoordinator', 2);
		const student = await createUser('student', 3);
		const otherAdmin = await createUser('admin', 4);

		const unverify = await request(app).put(`/users/verify/${student.id}`).set('Authorization', coordinator.auth);
		const removeStudent = await request(app).delete(`/users/delete/${student.id}`).set('Authorization', coordinator.auth);
		const removeAdmin = await request(app).delete(`/users/delete/${otherAdmin.id}`).set('Authorization', admin.auth);

		expect([unverify.status, removeStudent.status, removeAdmin.status]).toEqual([200, 200, 200]);
	});
});

describe('PUT /users/change-password', () => {
	it('should end the sessions from before the change', async () => {
		const student = await createUser('student', 1);

		const change = await request(app)
			.put('/users/change-password')
			.set('Authorization', student.auth)
			.send({ currentPassword: 'Password1', newPassword: 'NewPass1' });
		const after = await request(app).get('/token-check').set('Authorization', student.auth);

		expect([change.status, after.status]).toEqual([200, 401]);
	});
});
