from pathlib import Path

SKIP_ANYWHERE = frozenset({"__pycache__", "migrations", "tests", ".git", "node_modules"})


def backend_sources(root: Path, skip=SKIP_ANYWHERE, predicate=None) -> list[Path]:
    return sorted(
        path
        for path in root.rglob("*.py")
        if not any(part in skip for part in path.relative_to(root).parts)
        and (predicate is None or predicate(path.relative_to(root)))
    )
