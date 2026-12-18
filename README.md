# Al Ilm · العلم
Independent scholarly digital library and Android companion.

Migration baseline: `themonotheistmw/al-ilm@603a35d9096b5ec47271ddc0cc311f2e954131c0`. Preserve the existing library and original publication files; do not advertise an unverified Android build or cut over the old website until integrity and device checks pass.

## Current architecture
The canonical catalogue is `catalog.json`, maintained through the [publishing studio](https://al-ilm-scholarly-project.github.io/Library/admin/). It powers both website and native Android QA. GitHub Pages deployment and periodic refresh are not instantaneous server push. Original page assets and public APK remain unchanged. Native private QA builds and device acceptance are available under Actions. Production release requires owner authorization and original signing credentials, real editorial synchronization, and physical-device acceptance.
