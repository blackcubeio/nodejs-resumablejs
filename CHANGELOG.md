# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.0.0] - 2026-12-19

Initial release, published as `@blackcube/nodejs-resumablejs`. It replaces `@blackcube/nestjs-resumablejs`, published
as `1.0.0-rc1` only: the same service, without NestJS.

- The port of `blackcube/resumable` (PHP), without the HTTP: `ResumableService` tests, saves and assembles the chunks
  of Resumable.js in the temporary storage of `@blackcube/nodejs-fileprovider` (`@bltmp/<identifier>/`, then
  `@bltmp/<clean name>`), and deletes a temporary file; the routes stay the application's.
- No framework: `new ResumableService(fileProvider)`; under NestJS, a provider of the application.
- `handleTestChunk` (the `GET`: 200 or 204), `handleUploadChunk` (the `POST`: `{ complete, finalFilename }`),
  `deleteTmpFile` (a `ResumableError` outside `@bltmp`, a 403 for the application); the steps `chunkExists`,
  `saveChunk`, `isComplete`, `assemble`; `cleanFilename`, identical to the PHP.
- The chunks assembled in numeric order (`part10` after `part9`), as one stream.
- Not in the port: the preview.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
- Tested with a real `FileProvider` on local filesystems in a temporary folder, no mock.
- Peer dependency: `@blackcube/nodejs-fileprovider` `^1.0.0`.
