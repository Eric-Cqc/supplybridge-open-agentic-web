import importlib.util
import socket
import unittest
from pathlib import Path

path = Path(__file__).resolve().parents[1] / 'scripts' / 'test_browser.py'
spec = importlib.util.spec_from_file_location('buyer_browser_preflight', path)
browser_test = importlib.util.module_from_spec(spec)
spec.loader.exec_module(browser_test)


class BrowserPreflightTest(unittest.TestCase):
    def test_occupied_port_cannot_be_mistaken_for_our_server(self):
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            listener.listen()
            occupied = listener.getsockname()[1]
            original = browser_test.PORTS
            try:
                browser_test.PORTS = (occupied,)
                with self.assertRaisesRegex(RuntimeError, 'occupied'):
                    browser_test.check_ports()
            finally:
                browser_test.PORTS = original

    def test_an_available_port_passes_preflight(self):
        with socket.socket() as listener:
            listener.bind(('127.0.0.1', 0))
            available = listener.getsockname()[1]
        original = browser_test.PORTS
        try:
            browser_test.PORTS = (available,)
            browser_test.check_ports()
        finally:
            browser_test.PORTS = original


if __name__ == '__main__':
    unittest.main()
