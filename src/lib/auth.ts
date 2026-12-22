// Sign in with Apple or Google through Supabase.
//
// Apple uses the native iPhone sheet (works in Expo Go). Google opens a
// secure browser sheet and comes back to the app. Both need the providers
// turned on in your Supabase dashboard (README, "Turning on accounts").

import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export async function appleSignInAvailable() {
  if (Platform.OS !== 'ios' || !supabase) return false;
  return AppleAuthentication.isAvailableAsync();
}

/** Both return true once signed in, false if the person closed the sheet. */
export async function signInWithApple(): Promise<boolean> {
  if (!supabase) throw new Error('Accounts are not set up yet.');
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  if (!credential.identityToken) throw new Error('Apple did not return a sign-in token.');
  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
  });
  if (error) throw error;
  // Apple only sends your name the very first time, so keep it.
  const name = [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' ');
  if (name) await supabase.auth.updateUser({ data: { full_name: name } });
  return true;
}

export async function signInWithGoogle(): Promise<boolean> {
  if (!supabase) throw new Error('Accounts are not set up yet.');
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;

  const code = Linking.parse(result.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('Google sign-in did not finish. Please try again.');
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) throw exchangeError;
  return true;
}

export async function signOut() {
  // Only this phone: other phones stay signed in.
  const { error } = (await supabase?.auth.signOut({ scope: 'local' })) ?? {};
  if (error) throw error;
}

/**
 * Permanently deletes the signed-in account (and everything saved in it).
 * False if the person closed Apple's sheet instead.
 */
export async function deleteAccount(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  let appleCode: string | undefined;
  if (data.session?.user.app_metadata.providers?.includes('apple') && (await appleSignInAvailable())) {
    // Apple wants its sign-in revoked too, which takes a fresh code from its sheet.
    try {
      appleCode = (await AppleAuthentication.signInAsync()).authorizationCode ?? undefined;
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
      // Apple not answering is no reason to keep someone's account.
    }
  }
  const { error } = await supabase.functions.invoke('delete-account', { body: { appleCode } });
  if (error) throw new Error('Could not delete your account. Please try again.');
  // The account is gone, so this only has to forget it on the phone.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  return true;
}
