import os

# Path to your backend and ML_core directories
BACKEND_DIR = r"e:\PROJECTS\EntityEase\Backend"
ML_CORE_DIR = os.path.join(BACKEND_DIR, "ML_core")

# Get all Python modules in ML_core
ml_modules = [
    f.replace(".py", "") 
    for f in os.listdir(ML_CORE_DIR) 
    if f.endswith(".py") and f != "__init__.py"
]

# Prepare report
report = {}

for module in ml_modules:
    used = False
    # Walk through all backend files
    for root, _, files in os.walk(BACKEND_DIR):
        for file in files:
            if file.endswith(".py"):
                file_path = os.path.join(root, file)
                with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                    # Check for imports or module references
                    if f"from ML_core import {module}" in content or f"ML_core.{module}" in content:
                        used = True
                        break
        if used:
            break
    report[module] = "USED" if used else "NOT USED"

# Print report
print("\nML_core Usage Report:\n" + "-"*30)
for mod, status in report.items():
    print(f"{mod}: {status}")
