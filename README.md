# Budgy
On iPhone install Expo Go and visit https://snack.expo.dev in Safari. Request Desktop Website if needed. Replace App.js with the entire App.js text. Accept the editor's dependency prompts for expo-linear-gradient, expo-blur and @react-native-async-storage/async-storage. Use the SDK supported by your installed Expo Go. Choose My Device and open in Expo Go. If only a QR code appears, screenshot it and long press the code in Photos.
 
For a development server use Node 22.13+ and run npm ci then npm start. This project targets Expo SDK 56. A standalone iOS distribution requires signing.

Choose currency before entering expenses. Tap a day or use arrows to change dates. Tap an expense to edit or delete it. Data stays in local app storage. Removing the app or clearing its storage can erase records. Use sample data in Expo Go.

For an ad hoc IPA, use a private cloud terminal in this directory with Node 22.13+ and Git. Run npm ci, then npx eas-cli@latest login, npx eas-cli@latest init, npx eas-cli@latest device:create and npx eas-cli@latest build --platform ios --profile preview in order. Register the iPhone through the provided link before starting the build. Use your paid Apple Developer team and follow the signing prompts in EAS. Open the finished build link on the registered phone to install or download the IPA.
