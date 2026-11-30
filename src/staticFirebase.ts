export const auth = Object.freeze({ currentUser: null });
export const db = null;
export const googleProvider = null;

export async function signInWithGooglePopup(): Promise<never> {
  throw new Error('静态演示版未接入登录服务。');
}

export async function signOutUser(): Promise<never> {
  throw new Error('静态演示版未接入登录服务。');
}
