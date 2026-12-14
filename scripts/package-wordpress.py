"""Build or validate the single-file WordPress plugin, without extra files."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZipInfo

parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true")
source = Path("wordpress/linkwork-friends.php")
package = source.with_suffix(".zip")
entry = "linkwork-friends/" + source.name
if parser.parse_args().check:
    with ZipFile(package, "r") as archive:
        if archive.namelist() != [entry] or archive.read(entry) != source.read_bytes():
            raise ValueError("WordPress plugin archive does not match source")
else:
    info = ZipInfo(entry)
    info.external_attr = 0o100644 << 16
    with ZipFile(package, "w") as archive:
        archive.writestr(info, source.read_bytes())
