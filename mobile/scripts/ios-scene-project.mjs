import assert from 'node:assert/strict';

const delegate = '$(PRODUCT_MODULE_NAME).SceneDelegate';
const manifest = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      { UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: delegate },
    ],
  },
};

export function checkSceneProject({ plists, appDelegate, sceneDelegate, sources }) {
  for (const [file, info] of Object.entries(plists)) {
    assert.deepEqual(
      globalThis.structuredClone(info.UIApplicationSceneManifest),
      manifest,
      `${file} must declare the Expo scene manifest.`,
    );
  }
  assert.match(appDelegate, /class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider\b/);
  assert.match(sceneDelegate, /class SceneDelegate: ExpoAppSceneDelegate\b/);
  assert.equal(
    sources.filter((name) => name === 'SceneDelegate.swift in Sources').length,
    1,
    'The app target must compile SceneDelegate.swift exactly once.',
  );
}
