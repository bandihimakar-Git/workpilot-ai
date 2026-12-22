import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Ensure Firebase Auth persists across browser refreshes
void setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Unable to configure browserLocalPersistence:', err);
});

export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: the Firestore client is offline.');
    }
  }
}

void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : undefined;
  console.error('Firestore operation failed:', {
    operationType,
    path,
    ...(code ? { code } : {}),
    projectId: FIREBASE_PROJECT_ID,
    databaseId: FIRESTORE_DATABASE_ID,
    hasAuthUser: Boolean(auth.currentUser),
    emailVerified: Boolean(auth.currentUser?.emailVerified),
  });
  throw new Error(
    JSON.stringify({
      error: rawMessage,
      ...(code ? { code } : {}),
      operationType,
      path,
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIRESTORE_DATABASE_ID,
    })
  );
}

export function formatReadableFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo> & { code?: string };
    if (parsed.error) {
      const lower = parsed.error.toLowerCase();
      if (
        parsed.code === 'permission-denied' ||
        lower.includes('permission-denied') ||
        lower.includes('missing or insufficient permissions')
      ) {
        if (parsed.path?.startsWith('users/') && parsed.path.split('/').length === 2) {
          return `Permission denied on ${parsed.path} in project "${FIREBASE_PROJECT_ID}" (${FIRESTORE_DATABASE_ID}). Open Firebase Console → ${FIREBASE_PROJECT_ID} → Firestore Database → Rules, paste the full contents of firestore.rules from this project, and click Publish.`;
        }
        return `Permission denied on ${parsed.path || 'workspace record'} in project "${FIREBASE_PROJECT_ID}" (${FIRESTORE_DATABASE_ID}). Ensure your email is verified, you are signed in as the workspace owner, and firestore.rules are published to ${FIREBASE_PROJECT_ID}.`;
      }
      if (lower.includes('quota')) {
        return 'Firestore daily quota exceeded. Please try again tomorrow (midnight Pacific).';
      }
      return 'Unable to complete the cloud database operation. Please retry.';
    }
  } catch {
    // Not a JSON-serialized FirestoreErrorInfo
  }
  return raw.toLowerCase().includes('permission')
    ? `Permission denied. Ensure your email is verified, you are signed in as the workspace owner, and firestore.rules are published to ${FIREBASE_PROJECT_ID}.`
    : 'Unable to complete the cloud database operation. Please retry.';
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  const lower = message.toLowerCase();
  if (lower.includes('password_login_disabled')) {
    return `Email/Password sign-in is disabled for Firebase project "${FIREBASE_PROJECT_ID}" (auth/operation-not-allowed). Enable it in Firebase Console → Authentication → Sign-in method → Email/Password, then try again.`;
  }

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists (auth/email-already-in-use). Switch to Sign In or click Forgot password?';
    case 'auth/invalid-email':
      return 'Please enter a valid email address such as name@gmail.com (auth/invalid-email).';
    case 'auth/missing-email':
      return 'Please enter your email address (auth/missing-email).';
    case 'auth/missing-password':
      return 'Please enter your password (auth/missing-password).';
    case 'auth/invalid-credential':
      return 'Email or password was rejected (auth/invalid-credential). Check for typos, click Forgot password? to reset it, or switch to Create Account if you have not registered in this project yet.';
    case 'auth/wrong-password':
      return 'Incorrect password for this account (auth/wrong-password). Try again or click Forgot password?';
    case 'auth/user-not-found':
      return 'No account was found for this email (auth/user-not-found). Switch to Create Account to register.';
    case 'auth/weak-password':
      return 'Password is too weak (auth/weak-password). Use at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts detected (auth/too-many-requests). Please wait a couple of minutes before trying again.';
    case 'auth/quota-exceeded':
      return 'Firebase Authentication quota temporarily exceeded (auth/quota-exceeded). Please wait and try again later.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return `This verification or password reset link is invalid or has expired (${code}). Please request a new one.`;
    case 'auth/popup-closed-by-user':
      return 'Google Sign-In popup was closed before completing authentication (auth/popup-closed-by-user).';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup (auth/popup-blocked). Allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in request was cancelled because another popup is already open (auth/cancelled-popup-request).';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method (auth/account-exists-with-different-credential). Try signing in with Email/Password instead.';
    case 'auth/unauthorized-domain':
      return `This domain (${window.location.hostname}) is not authorized in Firebase project "${FIREBASE_PROJECT_ID}" (auth/unauthorized-domain). Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return `This sign-in provider is not enabled in Firebase project "${FIREBASE_PROJECT_ID}" (auth/operation-not-allowed). Enable both Email/Password and Google under Firebase Console → Authentication → Sign-in method, then save.`;
    case 'auth/network-request-failed':
      return 'Network error communicating with Firebase Authentication (auth/network-request-failed). Check your connection and retry.';
    case 'auth/user-disabled':
      return 'This user account has been disabled in Firebase Authentication (auth/user-disabled).';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign back in to complete this action (auth/requires-recent-login).';
    default:
      if (message.trim().startsWith('{')) {
        return formatReadableFirestoreError(error);
      }
      return code
        ? `Authentication error (${code}). Please try again.`
        : message && message.length < 160
        ? message
        : 'Authentication request failed. Please try again.';
  }
}
