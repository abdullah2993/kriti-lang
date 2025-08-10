/** @type {import('jest').Config} */
const config = {
  preset: "ts-jest",
  testEnvironment: "node",
  extensionsToTreatAsEsm: [".ts"],
  
  // Coverage settings
  collectCoverage: true,
  coverageDirectory: "coverage",
  coverageProvider: "v8",
  
  // Transform TypeScript files
  transform: {
    "^.+\\.ts$": ["ts-jest", {
      useESM: true
    }]
  },

  // Module settings
  moduleFileExtensions: ["ts", "js", "json"],
  
  // Test file patterns
  testMatch: [
    "**/__tests__/**/*.(spec|test).(ts|js)",
    "**/*.(spec|test).(ts|js)"
  ],
  
  // Clear mocks between tests
  clearMocks: true,
};

export default config;