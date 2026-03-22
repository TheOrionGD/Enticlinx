import traceback
try:
    import main
    with open("error.txt", "w", encoding="utf-8") as f:
        f.write("OK\n")
except Exception as e:
    with open("error.txt", "w", encoding="utf-8") as f:
        f.write(traceback.format_exc())
