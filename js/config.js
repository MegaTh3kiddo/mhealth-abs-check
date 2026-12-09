(function (global) {
  'use strict';

  const AppConfig = {
    APP_VERSION: '1.0.3',
    DEFAULT_ENDPOINT: 'https://api.gapgpt.ir/v1/chat/completions',
    DEFAULT_MODEL: 'gapgpt-deepseek-v4.1-flash',
    STORAGE_KEYS: {
      ENDPOINT: 'mhealth_abs_api_endpoint',
      MODEL: 'mhealth_abs_api_model',
      API_KEY: 'mhealth_abs_api_key',
      REMEMBER_KEY: 'mhealth_abs_remember_api_key',
    },
    REQUEST_TIMEOUT_MS: 150000,
    TEMPERATURE: 0.1,
  };

  global.MHealthApp = global.MHealthApp || {};
  global.MHealthApp.Config = AppConfig;
})(window);
