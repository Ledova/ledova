import importlib.util
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent


def load_gate(name):
    path = SCRIPTS / name
    spec = importlib.util.spec_from_file_location(path.stem.replace("-", "_"), path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
