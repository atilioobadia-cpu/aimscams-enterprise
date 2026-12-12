"""Drive the development bootstrap command through a disposable CI pseudo-terminal."""

import os
import pty
import select
import sys
import time


def main():
    pid, terminal = pty.fork()
    if pid == 0:
        os.execvp("dotnet", ["dotnet", sys.argv[1], "--provision-first-administrator"])

    prompts = [
        (b"Institution ID:", b"a1577ad5-f4a9-4a78-9227-74c744b9b973\n"),
        (b"Administrator email:", b"interactive@example.invalid\n"),
        (b"Password:", b"Synthetic-Aa1!long\n"),
        (b"Confirm password:", b"Synthetic-Aa1!long\n"),
    ]
    pending = b""
    deadline = time.monotonic() + 45
    try:
        for prompt, response in prompts:
            while prompt not in pending:
                remaining = deadline - time.monotonic()
                if remaining <= 0 or not select.select([terminal], [], [], remaining)[0]:
                    raise TimeoutError("The expected provisioning prompt did not appear.")
                pending += os.read(terminal, 4096)
            pending = pending.split(prompt, 1)[1]
            os.write(terminal, response)

        while time.monotonic() < deadline:
            exited, status = os.waitpid(pid, os.WNOHANG)
            if exited:
                if os.waitstatus_to_exitcode(status) != 0:
                    raise RuntimeError("The provisioning process failed.")
                print("Interactive synthetic provisioning completed.")
                return
            if select.select([terminal], [], [], 0.2)[0]:
                try:
                    os.read(terminal, 4096)
                except OSError:
                    pass
        raise TimeoutError("The provisioning process did not exit.")
    finally:
        os.close(terminal)


if __name__ == "__main__":
    main()
