import traceback
try:
    with open("error.txt", "w", encoding="utf-8") as f:
        f.write("OK\n")
except Exception:
    with open("error.txt", "w", encoding="utf-8") as f:
        f.write(traceback.format_exc())
