const expoPreset = require('jest-expo/jest-preset');

module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace(
      '/node_modules/',
      '/node_modules/(?!(?:css-select|css-what|boolbase|nth-check|domutils|dom-serializer|domhandler|domelementtype|entities)/)',
    ),
  ),
  testMatch: ['<rootDir>/src/**/*.test.ts', '<rootDir>/src/**/*.test.tsx'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^react$': '<rootDir>/node_modules/react',
    '^react/(.*)$': '<rootDir>/node_modules/react/$1',
    '^@tanstack/react-query$': '<rootDir>/node_modules/@tanstack/react-query',
  },
  clearMocks: true,
  restoreMocks: true,
  testTimeout: 15000,
};
