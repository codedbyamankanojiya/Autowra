const { resolve } = require('path');

/** Unit test configuration - no database required. */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: __dirname,
  testRegex: '\\.spec\\.ts$',
  testPathIgnorePatterns: ['/node_modules/', '/test/e2e/'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: resolve(__dirname, 'tsconfig.json'),
      },
    ],
  },
  moduleNameMapper: {
    '^@nestjs/common$': '<rootDir>/test/mocks/nestjs-common.ts',
    '^@nestjs/config$': '<rootDir>/test/mocks/nestjs-config.ts',
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.module.ts'],
  coverageDirectory: './coverage',
  testEnvironment: 'node',
  clearMocks: true,
  testTimeout: 30000,
};
