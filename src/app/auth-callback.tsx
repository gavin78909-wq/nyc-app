// Google sign-in comes back to this address. lib/auth.ts has already read it
// by then, so there's nothing to show.

import { Redirect } from 'expo-router';

export default function AuthCallback() {
  return <Redirect href="/" />;
}
