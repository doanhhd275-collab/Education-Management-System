#!/usr/bin/env python3
"""
Script tạo bcrypt hash cho mật khẩu (đọc từ tham số CLI hoặc nhập ẩn từ bàn phím).
Chạy: python scripts/gen_password.py
"""
import getpass
import sys

import bcrypt


def main() -> None:
    plain = sys.argv[1] if len(sys.argv) > 1 else getpass.getpass("Nhập mật khẩu cần băm bcrypt: ")
    if not plain:
        print("Mật khẩu không được để trống.", file=sys.stderr)
        sys.exit(1)

    hashed = bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    verified = bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    print(f"Bcrypt Hash: {hashed}")
    print(f"Verified   : {verified}")


if __name__ == "__main__":
    main()
