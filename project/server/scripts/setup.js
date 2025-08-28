const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');

/**
 * Setup script for ETPA Backend
 * Initializes directories, checks dependencies, and sets up the environment
 */

async function setup() {
  console.log('🚀 Setting up ETPA Backend...\n');
  
  try {
    // Create necessary directories
    await createDirectories();
    
    // Check system dependencies
    await checkSystemDependencies();
    
    // Create environment file if it doesn't exist
    await setupEnvironment();
    
    // Initialize database
    await initializeDatabase();
    
    console.log('✅ ETPA Backend setup completed successfully!\n');
    console.log('📋 Next steps:');
    console.log('   1. Review and update the .env file with your configuration');
    console.log('   2. Install system dependencies if needed (see documentation)');
    console.log('   3. Run "npm run dev" to start the development server');
    console.log('   4. Check the API documentation at /api/health\n');
    
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    process.exit(1);
  }
}

async function createDirectories() {
  console.log('📁 Creating directories...');
  
  const directories = [
    './data',
    './logs',
    './uploads',
    './temp'
  ];
  
  for (const dir of directories) {
    try {
      await fs.access(dir);
      console.log(`   ✓ ${dir} already exists`);
    } catch {
      await fs.mkdir(dir, { recursive: true });
      console.log(`   ✓ Created ${dir}`);
    }
  }
  
  console.log();
}

async function checkSystemDependencies() {
  console.log('🔍 Checking system dependencies...');
  
  const dependencies = [
    {
      name: 'tcpdump',
      command: 'tcpdump',
      args: ['--version'],
      required: true,
      description: 'Network packet capture tool'
    },
    {
      name: 'idevice_id',
      command: 'idevice_id',
      args: ['--help'],
      required: false,
      description: 'iOS device discovery (libimobiledevice)'
    },
    {
      name: 'adb',
      command: 'adb',
      args: ['version'],
      required: false,
      description: 'Android Debug Bridge'
    }
  ];
  
  for (const dep of dependencies) {
    try {
      await checkCommand(dep.command, dep.args);
      console.log(`   ✓ ${dep.name} is available`);
    } catch (error) {
      if (dep.required) {
        console.log(`   ❌ ${dep.name} is required but not found`);
        console.log(`      ${dep.description}`);
        throw new Error(`Missing required dependency: ${dep.name}`);
      } else {
        console.log(`   ⚠️  ${dep.name} is optional but not found`);
        console.log(`      ${dep.description}`);
      }
    }
  }
  
  console.log();
}

function checkCommand(command, args) {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, { stdio: 'ignore' });
    
    process.on('close', (code) => {
      if (code === 0 || code === 1) { // Some commands return 1 for --help
        resolve();
      } else {
        reject(new Error(`Command failed with code ${code}`));
      }
    });
    
    process.on('error', (error) => {
      reject(error);
    });
    
    // Timeout after 5 seconds
    setTimeout(() => {
      process.kill();
      reject(new Error('Command timeout'));
    }, 5000);
  });
}

async function setupEnvironment() {
  console.log('⚙️  Setting up environment...');
  
  const envPath = './.env';
  const envExamplePath = './.env.example';
  
  try {
    await fs.access(envPath);
    console.log('   ✓ .env file already exists');
  } catch {
    try {
      const envExample = await fs.readFile(envExamplePath, 'utf8');
      await fs.writeFile(envPath, envExample);
      console.log('   ✓ Created .env file from .env.example');
    } catch (error) {
      console.log('   ⚠️  Could not create .env file, please create it manually');
    }
  }
  
  console.log();
}

async function initializeDatabase() {
  console.log('🗄️  Initializing database...');
  
  try {
    const DatabaseManager = require('../services/DatabaseManager');
    const dbManager = new DatabaseManager();
    
    await dbManager.initialize();
    console.log('   ✓ Database initialized successfully');
    
    await dbManager.close();
  } catch (error) {
    console.log('   ❌ Database initialization failed:', error.message);
    throw error;
  }
  
  console.log();
}

// Run setup if this script is executed directly
if (require.main === module) {
  setup();
}

module.exports = { setup };