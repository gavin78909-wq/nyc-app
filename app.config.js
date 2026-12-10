// Adds your Google Maps API key to the app at build time, if you have one.
//
// The key is read from a file called `.env` in this folder (it is NOT saved
// to GitHub). Copy `.env.example` to `.env` and paste your key there.
//
// You do NOT need a key to test in Expo Go. You only need it for real builds
// (development builds, TestFlight, the App Store and Google Play).
// See README.md, "Adding your Google Maps key".

module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return config;

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['react-native-maps', { iosGoogleMapsApiKey: key, androidGoogleMapsApiKey: key }],
    ],
  };
};
