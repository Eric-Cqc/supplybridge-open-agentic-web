import json
import pathlib
import subprocess
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "build-site-config.py"
NAMES = ("supplier-alpha", "supplier-beta", "quality", "logistics")
NETWORKS = ("northstar_supply", "meridian_supply", "verity_quality", "routecraft_logistics")


class SiteConfigTests(unittest.TestCase):
    def test_configures_all_buyer_references_without_changing_source(self):
        original = (ROOT / "sites/buyer/app.js").read_bytes()
        with tempfile.TemporaryDirectory() as temp:
            output = pathlib.Path(temp) / "build"
            hosts = [f"https://peer{i}.example.test" for i in range(4)]
            args = ["python3", str(SCRIPT), "--output", str(output)]
            for name, host in zip(NAMES, hosts):
                args += [f"--{name}", host]
            subprocess.run(args, check=True, capture_output=True, text=True)
            buyer = output / "sites/buyer"
            manifest = json.loads((buyer / "agent-manifest.json").read_text())
            network = json.loads((buyer / "buyer_procurement.network.json").read_text())
            self.assertEqual(manifest["allowed_peers"], hosts)
            self.assertEqual(network["tools"][0]["tools"], [f"{host}/{n}" for host, n in zip(hosts, NETWORKS)])
            for filename in ("app.js", "links.json", "buyer_procurement.hocon", "buyer_procurement.network.json"):
                text = (buyer / filename).read_text()
                self.assertTrue(all(host in text for host in hosts), filename)
                self.assertNotIn("127.0.0.1:810", text)
            self.assertEqual((ROOT / "sites/buyer/app.js").read_bytes(), original)
            self.assertNotEqual(subprocess.run(args, capture_output=True).returncode, 0)
        self.assertEqual((ROOT / "sites/buyer/app.js").read_bytes(), original)

    def test_rejects_insecure_remote_and_invalid_or_duplicate_origins(self):
        with tempfile.TemporaryDirectory() as temp:
            for invalid in ("http://remote.example", "https://user:pass@example.test", "https://host.test/path", 'https://bad"host.test'):
                output = pathlib.Path(temp) / "build"
                result = subprocess.run(["python3", str(SCRIPT), "--output", str(output), "--quality", invalid], capture_output=True)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(output.exists())
            result = subprocess.run(["python3", str(SCRIPT), "--output", str(pathlib.Path(temp) / "same"),
                                     "--quality", "https://same.test", "--logistics", "https://same.test"], capture_output=True)
            self.assertNotEqual(result.returncode, 0)

    def test_swapping_default_origins_does_not_cascade(self):
        with tempfile.TemporaryDirectory() as temp:
            output = pathlib.Path(temp) / "build"
            subprocess.run(["python3", str(SCRIPT), "--output", str(output),
                            "--supplier-alpha", "http://127.0.0.1:8102",
                            "--supplier-beta", "http://127.0.0.1:8101"],
                           check=True, capture_output=True)
            manifest = json.loads((output / "sites/buyer/agent-manifest.json").read_text())
            self.assertEqual(manifest["allowed_peers"], ["http://127.0.0.1:8102", "http://127.0.0.1:8101",
                                                        "http://127.0.0.1:8103", "http://127.0.0.1:8104"])
            network = json.loads((output / "sites/buyer/buyer_procurement.network.json").read_text())
            self.assertEqual(network["tools"][0]["tools"][:2], ["http://127.0.0.1:8102/northstar_supply",
                                                               "http://127.0.0.1:8101/meridian_supply"])

    def test_judge_route_updates_generated_network_and_preserves_byok(self):
        with tempfile.TemporaryDirectory() as temp:
            output = pathlib.Path(temp) / "build"
            subprocess.run(["python3", str(SCRIPT), "--output", str(output),
                            "--supplier-alpha", "https://northstar.example.test",
                            "--judge-router", "http://127.0.0.1:8101/v1/",
                            "--judge-model", "review/model:tool-use"], check=True, capture_output=True)
            buyer = output / "sites/buyer"
            generated = json.loads((buyer / "agent-manifest.json").read_text())
            original = json.loads((ROOT / "sites/buyer/agent-manifest.json").read_text())
            self.assertTrue(generated["llm_router"]["publisher_funded"])
            self.assertFalse(generated["llm_router"]["mock"])
            self.assertEqual(generated["llm_router"]["base_url"], "http://127.0.0.1:8101/v1")
            self.assertEqual(generated["llm_router"]["byok_router"], original["llm_router"]["byok_router"])
            network = json.loads((buyer / "buyer_procurement.network.json").read_text())
            self.assertEqual(network["llm_config"]["model_name"], "review/model:tool-use")
            self.assertIn('"model_name": "review/model:tool-use"', (buyer / "buyer_procurement.hocon").read_text())

    def test_judge_route_rejects_insecure_overlapping_and_credentialed_urls(self):
        unsafe = ("http://review.example.test/v1", "https://user:fixture@example.test/v1",
                  "https://review.example.test/v1?key=fixture", "https://review.example.test/v1#bad",
                  "https://review.example.test/v1/../other", "https://review.example.test/v1/chat/completions",
                  "https://api.otari.ai/elsewhere", "http://127.0.0.1:8102/v1")
        with tempfile.TemporaryDirectory() as temp:
            output = pathlib.Path(temp) / "build"
            for url in unsafe:
                with self.subTest(url=url):
                    result = subprocess.run(["python3", str(SCRIPT), "--output", str(output),
                                             "--judge-router", url, "--judge-model", "review/model"], capture_output=True)
                    self.assertNotEqual(result.returncode, 0)
                    self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
