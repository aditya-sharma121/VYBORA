// Vitest global setup for jsdom environment
if (!window.URL.createObjectURL) {
  window.URL.createObjectURL = () => 'blob:mock-audio-url';
}
if (!window.URL.revokeObjectURL) {
  window.URL.revokeObjectURL = () => {};
}
