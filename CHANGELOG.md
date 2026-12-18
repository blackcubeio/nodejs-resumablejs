# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.0.0]

Initial release, published as `@blackcube/nestjs-resumablejs`.

- The port of `blackcube/resumable` (PHP), without the HTTP: `ResumableService` tests, saves and assembles the chunks
  of Resumable.js in the temporary storage of `@blackcube/nestjs-fileprovider` (`@bltmp/<identifier>/`, then
  `@bltmp/<clean name>`), and deletes a temporary file; the routes stay the application's.
- `handleTestChunk` (the `GET`: 200 or 204), `handleUploadChunk` (the `POST`: `{ complete, finalFilename }`),
  `deleteTmpFile` (a `ForbiddenException` outside `@bltmp`); the steps `chunkExists`, `saveChunk`, `isComplete`,
  `assemble`; `cleanFilename`, identical to the PHP.
- The chunks assembled in numeric order (`part10` after `part9`), as one stream.
- Not in the port: the preview.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
- Tested with a real `FileProvider` on local filesystems in a temporary folder, no mock.
- Peer dependencies: `@blackcube/nestjs-fileprovider` `^1.0.0`, `@nestjs/common` `^12.1.3`.
