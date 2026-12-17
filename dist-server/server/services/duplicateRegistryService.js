import crypto from 'node:crypto';
let ephemeralHmacKey = null;
function getFingerprintSecret() {
    const configured = (process.env.DUPLICATE_FINGERPRINT_SECRET || '').trim();
    if (configured.length >= 16)
        return configured;
    if (!ephemeralHmacKey) {
        ephemeralHmacKey = crypto.randomBytes(32).toString('hex');
    }
    return ephemeralHmacKey;
}
export function normalizeSyntheticCardLabel(testLabel) {
    return testLabel.trim().toUpperCase();
}
export function buildDuplicateRegistryKey(environment, testLabel) {
    const testLabelNormalized = normalizeSyntheticCardLabel(testLabel);
    const digest = crypto
        .createHash('sha256')
        .update(`${environment}:${testLabelNormalized}`)
        .digest('hex');
    const cardFingerprint = crypto
        .createHmac('sha256', getFingerprintSecret())
        .update(`${environment}:${testLabelNormalized}`)
        .digest('hex');
    return {
        registryId: `dup_${environment}_${digest.slice(0, 24)}`,
        testLabelNormalized,
        cardFingerprint,
    };
}
export function canReuseDuplicateRecord(record) {
    return record === null || record.status === 'released';
}
//# sourceMappingURL=duplicateRegistryService.js.map