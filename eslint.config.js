import globals from "globals";

export default [
  {
    files: ["app.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: {
        ...globals.browser,
        ...globals.es2021,
        // Third-party libraries loaded by index.html.
        supabase: "readonly",
        L: "readonly",
        QRCode: "readonly",
        DOMPurify: "readonly",
        marked: "readonly"
      }
    },
    rules: {
      "no-undef": "error"
    }
  }
];
