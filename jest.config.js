/**
 * The test suite of the service — a real `FileProvider` on local filesystems in a temporary folder, no mock.
 *
 * The tests run as ES modules (`--experimental-vm-modules` in `npm test`, `useESM` here), as those of
 * `@blackcube/nodejs-fileprovider`: it loads `file-type`, an ES module, by a dynamic import. The specs live in `tests/`.
 */
export default {
    moduleFileExtensions: ['js', 'json', 'ts'],
    rootDir: '.',
    roots: ['<rootDir>/tests'],
    testRegex: '.*\\.spec\\.ts$',
    extensionsToTreatAsEsm: ['.ts'],
    transform: {
        '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.spec.json', useESM: true }],
    },
    testEnvironment: 'node',
};
