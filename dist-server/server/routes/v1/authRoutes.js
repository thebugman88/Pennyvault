import { FieldValue } from 'firebase-admin/firestore';
import { Router } from 'express';
import { getFirebaseAdminFirestore, isIamPermissionDeniedError, } from '../../config/firebaseAdmin.js';
import { ROLE_PERMISSIONS } from '../../config/rbac.js';
import { requireSensitiveAuthenticatedUser, } from '../../middleware/auth.js';
import { enforceEdgeRateLimit } from '../../middleware/rateLimit.js';
export const authRouter = Router();
authRouter.post('/session', enforceEdgeRateLimit('auth_session'), requireSensitiveAuthenticatedUser, async (req, res, next) => {
    try {
        const authReq = req;
        const { caller } = authReq;
        let profileSynced = false;
        let iamStatus = 'connected';
        if (caller.emailVerified && caller.email) {
            try {
                const db = getFirebaseAdminFirestore();
                const userRef = db.collection('users').doc(caller.uid);
                const snap = await userRef.get();
                if (!snap.exists) {
                    await userRef.set({
                        uid: caller.uid,
                        displayName: caller.displayName.slice(0, 80),
                        email: caller.email.slice(0, 160),
                        preferredRewardCategory: 'retail',
                        emailNotifications: true,
                        role: caller.role,
                        availablePoints: 0,
                        pendingPoints: 0,
                        reservedPoints: 0,
                        redeemedPoints: 0,
                        reversedPoints: 0,
                        fractionalRemainderHundredths: 0,
                        lifetimeRecoveredCents: 0,
                        totalSubmissions: 0,
                        createdAt: FieldValue.serverTimestamp(),
                        updatedAt: FieldValue.serverTimestamp(),
                    });
                }
                profileSynced = true;
            }
            catch (err) {
                if (isIamPermissionDeniedError(err)) {
                    iamStatus = 'iam_restricted';
                }
                else {
                    throw err;
                }
            }
        }
        res.json({
            requestId: authReq.requestId,
            uid: caller.uid,
            email: caller.email,
            emailVerified: caller.emailVerified,
            role: caller.role,
            isAdmin: caller.isAdmin,
            revocationChecked: caller.revocationChecked,
            permissions: ROLE_PERMISSIONS[caller.role],
            profileSynced,
            iamStatus,
        });
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=authRoutes.js.map