import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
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

  const verifySpinner = ora('Verifying token...').start();
  try {
    const username = await verifyToken(answers.token);
    await setGithubToken(answers.token);
    verifySpinner.succeed(chalk.green(`Success! Logged into GitHub as: ${username}`));
  } catch (e) {
    verifySpinner.fail(chalk.red('Login failed! Invalid or expired token.'));
  }
}
