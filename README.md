# CodeCtrl

CodeCtrl is a fast, intuitive CLI tool and interactive REPL designed to seamlessly archive coding projects, push them to a remote Git provider, clean up local workspace storage, and instantly restore them down the line.

## Core Features

- **Interactive REPL Terminal**: A complete standalone shell (`codectrl> `) letting you navigate your internal system, review projects, and issue commands.
- **Auto-Provisioning**: Integrates fully with the GitHub API to silently auto-configure and execute pushes without passwords, generating a private repository for your local app simultaneously.
- **Smart Tracking**: Never lose an archived project. The tool manages a system-wide tracking JSON registry (`~/.codectrl.json`).
- **Disk Archiving**: Offers intelligent deletion of the directory post-sync, guaranteeing your storage is kept low with no risk of code loss.

## Installation / Usage

1. Clone or download this project.
2. In the project directory, run:
```bash
npm install
npm link        # Or sudo npm link
```
3. Type `codectrl` to open the terminal.

## Commands List

- `login`: Set up your interactive environment using a GitHub Personal Access Token (PAT).
- `save [dir]`: Save the current (or specified) folder, prepare it logically, commit missing components, and initialize internet syncing before asking if you'd like to archive.
- `list`: Show all tracked projects and states from your internal registry.
- `clone`: Browse your verified GitHub repositories graphically and clone directly inward.
- `restore <name>`: Reactivate and download a previously archived environment.
- `remove <name>`: Drop tracking for a project without affecting local files.
- `path <dir>` (or `cd`): Internal folder browsing inside the CodeCtrl workspace.

## Setup Requirements

CodeCtrl requires Node > 18.x locally. A standard `repo` scope GitHub Personal Access Token (PAT) is required to run the automated commands.
