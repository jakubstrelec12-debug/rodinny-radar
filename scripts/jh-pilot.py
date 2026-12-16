#!/usr/bin/env python3
"""Generate reviewed pilot rows from the municipal XML, without writing the DB.
Usage: python3 scripts/jh-pilot.py /path/to/xmlevents.xml
Filter to reviewed family listings, don't silently publish changes in date/time.
"""
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import sys
import xml.etree.ElementTree as ET

# ID: (category, original summary, earliest age, advertised base price,
#      confirmed local starting date/time for single-day events)
CURATED = {
    "8077": ("Kultura","Výstava prostorových pohádkových ilustrací a knih. Otevírací dobu a sváteční výjimky si ověřte před cestou.",None,None,None),
    "8836": ("Kultura","Masopustní pohádka v podání Divadla Kapsa.",None,None,"2027-01-24 16:00"),
    "8843": ("Kultura","Pohádkové představení Liduščina divadla.",None,None,"2027-02-21 16:00"),
    "8849": ("Kultura","Čertovská pohádka v podání Divadla Scéna.",None,None,"2027-04-18 16:00"),
    "8852": ("Kultura","Divadelní představení Anděl páně: Modré z nebe.",None,None,"2027-05-09 16:00"),
    "9136": ("Kultura","Vánoční prohlídka bývalé jezuitské koleje s průvodcem v kostýmu. Ověřte si podmínky účasti v detailu.",None,None,"2026-12-27 16:30"),
    "9190": ("Kultura","Stromečky zdobily děti z místních škol a školek. Provozní dobu si ověřte v muzeu.",None,None,None),
    "9258": ("Kultura","Rodinný tříkrálový ples s živou hudbou a tanečním programem.",None,None,"2027-01-09 19:00"),
    "9261": ("Kultura","Divadelní pohádka o třech prasátkách.",None,None,"2027-03-14 16:00"),
    "9283": ("Kultura","Vánoční dětské představení s Karol a Kvídem. Před cestou ověřte dostupnost vstupenek.",None,None,"2026-12-19 16:00"),
    "9301": ("Kultura","Výstava betlémů Vojtěcha Kubašty v kostele sv. Jana Křtitele. Otevírací dobu ověřte u muzea.",None,None,None),
    "9309": ("Kultura","Večerní prohlídky pohyblivých Krýzových jesliček a jihočeských betlémů. Dětskou cenu a dostupnost vstupenek ověřte u muzea.",None,100,"2026-12-19 17:30"),
    "9314": ("Kultura","Hudební loutková pohádka o ovečce a starém pastýři. Pořadatel doporučuje dětem od čtyř let.",4,None,"2026-12-20 15:00"),
    "9403": ("Kino","Pásmo krátkých pohádek pro nejmenší v kině Střelnice.",None,None,"2026-12-20 15:00"),
    "9438": ("Kultura","Vánoční setkání na nádraží s hudbou a programem pro děti. Nejde o jízdu vlakem.",None,None,"2026-12-19 15:00"),
    "9443": ("Kultura","Pohádka o malé čarodějnici a jejím havranovi v místní ZUŠ.",None,None,"2027-01-17 15:00"),
    "9509": ("Kino","Zimní pásmo pohádek pro nejmenší v kině Střelnice.",None,None,"2027-01-24 15:00"),
}
# Municipal venue link provides these exact coordinates for Kino Střelnice.
CINEMA = (49.14568694, 15.00363194)
PRAGUE = ZoneInfo("Europe/Prague")

def stamp(day, clock):
    return datetime.fromisoformat(day+"T"+clock).replace(tzinfo=PRAGUE).isoformat()

def rows(path):
    events = ET.fromstring(Path(path).read_bytes()).findall("event")
    ids = set()
    for e in events:
        eid = e.findtext("id")
        if eid not in CURATED:
            continue
        if eid in ids:
            raise ValueError(f"Duplicated municipal ID {eid}")
        ids.add(eid)
        category, summary, min_age, price, expected = CURATED[eid]
        periods = e.findall("dates/date")
        if len(periods) != 1:
            raise ValueError(f"Check changed schedule for {eid}")
        date = periods[0]
        start_day, start_clock = date.findtext("start_date"), date.findtext("start_time")
        end_day, end_clock = date.findtext("end_date"), date.findtext("end_time")
        if expected and expected != f"{start_day} {start_clock}":
            raise ValueError(f"Schedule changed for {eid}")
        if expected is None and (not end_day or not start_day or start_day==end_day):
            raise ValueError(f"Check exhibition dates for {eid}")
        if (end_day or start_day) < datetime.now(PRAGUE).date().isoformat():
            continue
        venue = e.findtext("places/place/object")
        street = e.findtext("places/place/street")
        url=e.findtext("details/url") or ""
        if not url.startswith("https://www.jh.cz/dre-cs/"+eid+"-"):
            raise ValueError(f"Check source URL for {eid}")
        coords = CINEMA if venue=="Kino Střelnice" else (None,None)
        yield dict(source_url=url,title=e.findtext("name"),description=summary,city="Jindřichův Hradec",
            venue=", ".join(x for x in (venue,street) if x),latitude=coords[0],longitude=coords[1],
            category=category,starts_at=stamp(start_day,start_clock or "00:00"),
            ends_at=stamp(end_day,end_clock or "23:59:59") if end_day and (expected is None or end_clock) else None,
            min_age=min_age,price_czk=price,environment="outdoor" if eid=="9438" else "indoor")

if __name__=="__main__":
    print(json.dumps(list(rows(sys.argv[1])),ensure_ascii=False))
