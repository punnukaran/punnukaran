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
        marked: "readonly",
        // Public handlers attached to window and called from inline HTML.
        closeCategoryMenu: "readonly",
        homeSlide: "readonly",
        adminMoveItem: "readonly",
        updateHomeSliderCropPreview: "readonly",
        downloadBackup: "readonly"
      }
    },
    rules: {
      "no-undef": "error"
    }
  }
];
