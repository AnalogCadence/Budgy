const { withDangerousMod } = require('expo/config-plugins');
const { generateImageAsync } = require('@expo/image-utils');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');

const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };

module.exports = function withAndroidDarkIcon(config) {
  return withDangerousMod(config, ['android', async (result) => {
    const { projectRoot, platformProjectRoot } = result.modRequest;
    const src = path.join(projectRoot, 'assets', 'Budgy-Icon-Dark.png');
    for (const [density, size] of Object.entries(densities)) {
      const folder = path.join(platformProjectRoot, 'app/src/main/res', `mipmap-night-${density}`);
      await mkdir(folder, { recursive: true });
      for (const [name, round] of [['ic_launcher', false], ['ic_launcher_round', true]]) {
        const { source } = await generateImageAsync(
          { projectRoot, cacheType: 'budgy-night-launcher' },
          { src, width: size, height: size, resizeMode: 'cover',
            backgroundColor: '#151517', borderRadius: round ? size / 2 : undefined },
        );
        await writeFile(path.join(folder, `${name}.png`), source);
      }
    }
    return result;
  }]);
};
