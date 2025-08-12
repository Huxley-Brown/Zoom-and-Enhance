const { QueryInterface, DataTypes } = require('sequelize');

module.exports = {
  up: async (queryInterface) => {
    // Create ENUM types first
    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_sessions_session_type" AS ENUM ('user', 'guest');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_files_file_type" AS ENUM ('image', 'video', 'document', 'other');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_ai_jobs_job_type" AS ENUM ('super-resolution', 'face-enhancement', 'hybrid', 'crop', 'custom');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_ai_jobs_status" AS ENUM ('pending', 'processing', 'completed', 'failed', 'cancelled');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryInterface.sequelize.query(`
      DO $$ BEGIN
        CREATE TYPE "enum_ai_jobs_model_provider" AS ENUM ('replicate', 'stability', 'openai', 'local');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // Create users table
    await queryInterface.createTable('users', {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
      },
      username: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true,
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      first_name: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      last_name: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      is_email_verified: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      email_verification_token: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      password_reset_token: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      password_reset_expires: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      last_login: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      login_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      preferences: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    });

    // Create sessions table
    await queryInterface.createTable('sessions', {
      id: {
        type: DataTypes.STRING(64),
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      session_type: {
        type: DataTypes.ENUM('user', 'guest'),
        allowNull: false,
        defaultValue: 'guest',
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      ip_address: {
        type: DataTypes.INET,
        allowNull: true,
      },
      user_agent: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      last_activity: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      data: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    });

    // Create files table
    await queryInterface.createTable('files', {
      id: {
        type: DataTypes.STRING(64),
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      session_id: {
        type: DataTypes.STRING(64),
        allowNull: false,
        references: {
          model: 'sessions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      filename: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      original_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      mimetype: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      size: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      path: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      file_type: {
        type: DataTypes.ENUM('image', 'video', 'document', 'other'),
        allowNull: false,
      },
      is_processed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      is_public: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      download_count: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      last_accessed: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      dimensions: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      processing_results: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      tags: {
        type: DataTypes.ARRAY(DataTypes.STRING),
        allowNull: false,
        defaultValue: [],
      },
      checksum: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    });

    // Create ai_jobs table
    await queryInterface.createTable('ai_jobs', {
      id: {
        type: DataTypes.STRING(64),
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      input_file_id: {
        type: DataTypes.STRING(64),
        allowNull: false,
        references: {
          model: 'files',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      output_file_id: {
        type: DataTypes.STRING(64),
        allowNull: true,
        references: {
          model: 'files',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      job_type: {
        type: DataTypes.ENUM('super-resolution', 'face-enhancement', 'hybrid', 'crop', 'custom'),
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      priority: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      model_name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      model_version: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      model_provider: {
        type: DataTypes.ENUM('replicate', 'stability', 'openai', 'local'),
        allowNull: false,
      },
      parameters: {
        type: DataTypes.JSONB,
        allowNull: false,
      },
      prediction_id: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
      progress: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      completed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      processing_time: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      error_message: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      logs: {
        type: DataTypes.ARRAY(DataTypes.TEXT),
        allowNull: false,
        defaultValue: [],
      },
      metadata: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      results: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      updated_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      deleted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    });

    // Create indexes for better performance
    await queryInterface.addIndex('users', ['email'], { unique: true });
    await queryInterface.addIndex('users', ['username'], { unique: true });
    await queryInterface.addIndex('users', ['is_active']);
    await queryInterface.addIndex('users', ['created_at']);
    await queryInterface.addIndex('users', ['last_login']);

    await queryInterface.addIndex('sessions', ['user_id']);
    await queryInterface.addIndex('sessions', ['session_type']);
    await queryInterface.addIndex('sessions', ['is_active']);
    await queryInterface.addIndex('sessions', ['expires_at']);
    await queryInterface.addIndex('sessions', ['last_activity']);
    await queryInterface.addIndex('sessions', ['created_at']);

    await queryInterface.addIndex('files', ['user_id']);
    await queryInterface.addIndex('files', ['session_id']);
    await queryInterface.addIndex('files', ['file_type']);
    await queryInterface.addIndex('files', ['mimetype']);
    await queryInterface.addIndex('files', ['is_processed']);
    await queryInterface.addIndex('files', ['is_public']);
    await queryInterface.addIndex('files', ['expires_at']);
    await queryInterface.addIndex('files', ['created_at']);
    await queryInterface.addIndex('files', ['last_accessed']);

    // GIN index for array fields
    await queryInterface.sequelize.query('CREATE INDEX CONCURRENTLY IF NOT EXISTS "files_tags_gin" ON "files" USING gin ("tags")');

    await queryInterface.addIndex('ai_jobs', ['user_id']);
    await queryInterface.addIndex('ai_jobs', ['input_file_id']);
    await queryInterface.addIndex('ai_jobs', ['output_file_id']);
    await queryInterface.addIndex('ai_jobs', ['job_type']);
    await queryInterface.addIndex('ai_jobs', ['status']);
    await queryInterface.addIndex('ai_jobs', ['model_provider']);
    await queryInterface.addIndex('ai_jobs', ['priority']);
    await queryInterface.addIndex('ai_jobs', ['created_at']);
    await queryInterface.addIndex('ai_jobs', ['started_at']);
    await queryInterface.addIndex('ai_jobs', ['completed_at']);
    await queryInterface.addIndex('ai_jobs', ['prediction_id']);

    console.log('✅ Database tables and indexes created successfully');
  },

  down: async (queryInterface) => {
    // Drop tables in reverse order (respecting foreign key constraints)
    await queryInterface.dropTable('ai_jobs');
    await queryInterface.dropTable('files');
    await queryInterface.dropTable('sessions');
    await queryInterface.dropTable('users');

    // Drop ENUM types
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_sessions_session_type"');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_files_file_type"');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_ai_jobs_job_type"');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_ai_jobs_status"');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_ai_jobs_model_provider"');

    console.log('✅ Database tables and types dropped successfully');
  }
}; 