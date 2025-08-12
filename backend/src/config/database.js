require('dotenv').config();

module.exports = {
  development: {
    username: process.env.DB_USER || 'zoom_enhance_user',
    password: process.env.DB_PASSWORD || 'zoom_enhance_password',
    database: process.env.DB_NAME || 'zoom_enhance',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    dialect: 'postgres',
    logging: process.env.ENABLE_DATABASE_LOGGING === 'true' ? console.log : false,
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '10'),
      min: parseInt(process.env.DB_POOL_MIN || '2'),
      acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000'),
      idle: parseInt(process.env.DB_POOL_IDLE || '10000'),
    },
    define: {
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  },
  test: {
    username: process.env.DB_USER || 'zoom_enhance_user',
    password: process.env.DB_PASSWORD || 'zoom_enhance_password',
    database: process.env.DB_NAME + '_test' || 'zoom_enhance_test',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    dialect: 'postgres',
    logging: false,
  },
  production: {
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    dialect: 'postgres',
    logging: false,
    ssl: process.env.DB_SSL === 'true',
    dialectOptions: {
      ssl: process.env.DB_SSL === 'true' ? {
        require: true,
        rejectUnauthorized: false
      } : false
    },
    pool: {
      max: parseInt(process.env.DB_POOL_MAX || '20'),
      min: parseInt(process.env.DB_POOL_MIN || '5'),
      acquire: parseInt(process.env.DB_POOL_ACQUIRE || '30000'),
      idle: parseInt(process.env.DB_POOL_IDLE || '10000'),
    },
    define: {
      timestamps: true,
      underscored: true,
      paranoid: true,
    },
  }
}; 