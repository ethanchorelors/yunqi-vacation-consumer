const disabled = async (): Promise<never> => {
  throw new Error('静态演示版未接入 Firebase 云端同步，未提交真实数据。');
};

export const ensureCloudUserDocuments = (..._args: unknown[]) => disabled();
export const publishPublicPackageReviewToCloud = (..._args: unknown[]) => disabled();
export const syncBookingsDeltaToCloud = (..._args: unknown[]) => disabled();
export const syncButlerRequestsDeltaToCloud = (..._args: unknown[]) => disabled();
export const syncInvoiceTitlesDeltaToCloud = (..._args: unknown[]) => disabled();
export const syncPrivatePersonaToCloud = (..._args: unknown[]) => disabled();
export const syncTravelersDeltaToCloud = (..._args: unknown[]) => disabled();
export const syncUserProfileToCloud = (..._args: unknown[]) => disabled();

export const subscribePublicPackageReviews = (..._args: unknown[]) => () => undefined;
export const subscribeUserAccountSnapshots = (..._args: unknown[]) => () => undefined;
