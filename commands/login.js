import inquirer from 'inquirer';
import { setGithubToken } from '../lib/registry.js';
import { verifyToken } from '../lib/github.js';

export default async function loginCommand() {
  const answers = await inquirer.prompt([
    {
      type: 'password',
      name: 'token',
      message: 'Enter your GitHub Personal Access Token (PAT):',
      validate: (input) => input.length > 0 ? true : 'Token cannot be empty.',
    }
  ]);

  console.log('Verifying token...');
  try {
    const username = await verifyToken(answers.token);
    await setGithubToken(answers.token);
    console.log(`Success! Logged into GitHub as: ${username}`);
  } catch (e) {
    console.error('Login failed! Invalid or expired token.');
  }
}
