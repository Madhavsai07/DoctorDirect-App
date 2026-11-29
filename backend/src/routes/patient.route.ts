import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { userRepository } from '../repositories/user.repository';
import {
  validateProfileDateOfBirth,
  validateProfileName,
  validateProfilePhone,
  validateProfileText,
} from '../utils/profile-validation';

const patientRouter = Router();

/**
 * GET /api/v1/patient/me
 *
 * Protected route for authenticated patients only.
 * Enforces role === 'patient'.
 */
patientRouter.get(
  '/me',
  requireAuth,
  requireRole('patient'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user!;
      const profile = await userRepository.getPatientProfile(user.id);

      res.status(200).json({
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.first_name,
          lastName: user.last_name,
          phone: user.phone,
        },
        profile,
      });
    } catch (err) {
      next(err);
    }
  }
);

patientRouter.patch(
  '/me',
  requireAuth,
  requireRole('patient'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as Record<string, unknown>;
      const gender = validateProfileText(body.gender, 'Gender', 20);
      if (gender && !['male', 'female', 'other', 'prefer_not_to_say'].includes(gender)) {
        throw Object.assign(new Error('Choose a valid gender option.'), { status: 422 });
      }

      const updated = await userRepository.updatePatientProfile(req.user!.id, {
        firstName: validateProfileName(body.firstName, 'First name'),
        lastName: validateProfileName(body.lastName, 'Last name'),
        phone: validateProfilePhone(body.phone, 'Phone number'),
        dateOfBirth: validateProfileDateOfBirth(body.dateOfBirth),
        gender,
        bloodGroup: validateProfileText(body.bloodGroup, 'Blood group', 10),
        emergencyContactName: validateProfileText(body.emergencyContactName, 'Emergency contact name', 100),
        emergencyContactPhone: validateProfilePhone(body.emergencyContactPhone, 'Emergency contact phone'),
        medicalHistory: validateProfileText(body.medicalHistory, 'Medical history', 4000),
        allergies: validateProfileText(body.allergies, 'Allergies', 4000),
      });

      res.json({
        user: {
          id: updated.user.id,
          email: updated.user.email,
          role: updated.user.role,
          firstName: updated.user.first_name,
          lastName: updated.user.last_name,
          phone: updated.user.phone,
        },
        profile: updated.profile,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default patientRouter;
