from pathlib import Path

BASE_DIR = Path("OpportunityPilot")

DIRS = [
    "src/agents",
    "src/orchestrator",
    "src/sources",
    "src/intelligence",
    "src/maintenance",
    "src/database",
    "src/reporting",
    "src/logging",
    "src/config",
    "tests/unit",
    "tests/integration",
    "tests/fixtures",
    "tests/recovery",
    "docs",
    "reports",
    "runs",
    "data",
]

FILES = {
    ".env.example": (
        "NODE_ENV=development\n"
        "DATABASE_PATH=./data/opportunitypilot.sqlite\n"
        "LOG_LEVEL=info\n"
        "REPORTS_DIR=./reports\n"
        "TIRION_API_KEY=replace_with_your_local_secret\n"
        "FUTURE_AGI_API_KEY=replace_with_your_local_secret\n"
        "SONAR_TOKEN=replace_with_your_local_secret\n"
    ),
    ".gitignore": (
        "node_modules/\n"
        "dist/\n"
        ".env\n"
        ".env.*\n"
        "!.env.example\n"
        "data/\n"
        "runs/\n"
        "reports/\n"
        "*.sqlite\n"
        "*.db\n"
        "*.log\n"
        "coverage/\n"
        ".DS_Store\n"
        "Thumbs.db\n"
    ),
    "LICENSE": "",
    "README.md": (
        "# OpportunityPilot\n\n"
        "Autonomous Job Discovery & Intelligence System.\n"
        "Discover opportunities while you sleep. Wake up ready to apply.\n"
    ),
    "package.json": (
        '{\n'
        '  "name": "opportunity-pilot",\n'
        '  "version": "0.1.0",\n'
        '  "private": true,\n'
        '  "type": "module"\n'
        '}\n'
    ),
    "tsconfig.json": (
        '{\n'
        '  "compilerOptions": {\n'
        '    "target": "ES2022",\n'
        '    "module": "NodeNext",\n'
        '    "moduleResolution": "NodeNext",\n'
        '    "outDir": "./dist",\n'
        '    "rootDir": "./src",\n'
        '    "strict": true,\n'
        '    "esModuleInterop": true,\n'
        '    "skipLibCheck": true\n'
        '  },\n'
        '  "include": ["src/**/*"]\n'
        '}\n'
    ),
    "docs/SRS.md": "# OpportunityPilot SRS v1.1\n",
}

def create_structure() -> None:
    BASE_DIR.mkdir(parents=True, exist_ok=True)

    for folder in DIRS:
        path = BASE_DIR / folder
        path.mkdir(parents=True, exist_ok=True)

    for file_path, content in FILES.items():
        target = BASE_DIR / file_path
        if not target.exists():
            target.write_text(content, encoding="utf-8")

    # Also create a local .env copy (gitignored) so you're ready to fill in secrets
    env_local = BASE_DIR / ".env"
    if not env_local.exists():
        env_local.write_text(FILES[".env.example"], encoding="utf-8")

    print(f"Created OpportunityPilot structure at: {BASE_DIR.resolve()}")

if __name__ == "__main__":
    create_structure()
