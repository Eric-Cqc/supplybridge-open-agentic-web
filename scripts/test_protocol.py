import json, pathlib, unittest
from html.parser import HTMLParser

ROOT=pathlib.Path(__file__).resolve().parents[1]
SITES=ROOT/"sites"

class PageLinks(HTMLParser):
 def __init__(self):
  super().__init__()
  self.hrefs=set()

 def handle_starttag(self, tag, attrs):
  if tag=="a":
   self.hrefs.add(dict(attrs).get("href"))

class ProtocolArtifactTests(unittest.TestCase):
 def test_each_site_publishes_manifest_and_network(self):
  for site in SITES.iterdir():
   if not site.is_dir(): continue
   m=json.loads((site/"agent-manifest.json").read_text())
   self.assertTrue(m["networks"])
   for entry in m["networks"]:
    self.assertTrue((site/entry["hocon"]).is_file())
    n=json.loads((site/entry["hocon"]).read_text())
    self.assertIsInstance(n["tools"],list)
    self.assertTrue(any(a["name"]==entry["front_man"] for a in n["tools"]))
 def test_each_site_links_to_its_public_protocol_files(self):
  for manifest in sorted(SITES.glob("*/agent-manifest.json")):
   with self.subTest(site=manifest.parent.name):
    links=PageLinks()
    links.feed(manifest.with_name("index.html").read_text())
    self.assertIn(f"./{manifest.name}",links.hrefs)
    for entry in json.loads(manifest.read_text())["networks"]:
     self.assertIn(entry["hocon"],links.hrefs)
 def test_buyer_has_four_exact_peer_urls(self):
  n=json.loads((SITES/"buyer"/"buyer_procurement.network.json").read_text())
  urls=n["tools"][0]["tools"]
  self.assertEqual(len(urls),4)
  self.assertTrue(all(u.startswith("http://127.0.0.1:810") for u in urls))
 def test_peer_origins_are_declared(self):
  m=json.loads((SITES/"buyer"/"agent-manifest.json").read_text())
  self.assertEqual(len(m["allowed_peers"]),4)
 def test_no_real_purchase_endpoint_or_credentials(self):
  text="".join(p.read_text(errors="ignore") for p in ROOT.rglob("*") if p.is_file() and p.suffix in (".js",".json",".html"))
  self.assertIsNone(__import__("re").search(r"sk-[A-Za-z0-9]{20,}",text))
  self.assertNotIn("api.stripe.com",text)
  self.assertNotIn("checkout.stripe.com",text)
 def test_each_peer_publishes_simulated_read_fixture(self):
  for name in ("supplier_alpha","supplier_beta","quality","logistics"):
   data=json.loads((SITES/name/"demo-capability.json").read_text())
   self.assertIs(data.get("simulation"),True)
   if name.startswith("supplier_"):
    self.assertTrue(data.get("supportedSpecification"))
    self.assertTrue(data.get("destinationCoverage"))
    self.assertTrue(data.get("coverageEvidence",{}).get("specification"))
    self.assertTrue(data.get("coverageEvidence",{}).get("destination"))
   elif name=="quality":
    self.assertTrue(data.get("supportedSpecifications"))
    self.assertTrue(data.get("destinationCoverage"))
   elif name=="logistics":
    self.assertTrue(data.get("destinationCoverage"))
    self.assertTrue(data.get("bySupplier"))
 def test_peer_data_explicitly_simulated(self):
  for p in SITES.rglob("*.network.json"):
   self.assertTrue(json.loads(p.read_text())["metadata"].get("simulation"))
if __name__=="__main__": unittest.main(verbosity=2)
