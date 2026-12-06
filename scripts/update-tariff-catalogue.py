import json,re,urllib.request,datetime
from pathlib import Path
url='https://hts.usitc.gov/reststop/exportList?from=0101&to=9706&format=JSON&styles=true'
with urllib.request.urlopen(url,timeout=60) as response: rows=json.load(response)
date=datetime.datetime.now(datetime.timezone.utc).date().isoformat();groups={};stack=[]
for row in rows:
 code=re.sub(r'\D','',row.get('htsno',''));desc=re.sub('<[^>]+>',' ',row.get('description',''));desc=re.sub(r'&[^;]+;',' ',desc);desc=re.sub(r'\s+',' ',desc).strip(' :;');level=int(row.get('indent') or 0)
 while stack and stack[-1][0]>=level:stack.pop()
 if desc:stack.append((level,desc))
 if len(code)<4 or not 1<=int(code[:2])<=97 or code.startswith('77'):continue
 g=groups.setdefault(code[:4],{'code':code[:4],'label':None,'labels':[]});path='; '.join(v for _,v in stack)
 if len(code)==4:g['label']=desc
 if desc.lower() not in ['other','other:'] and len(desc)>3:g['labels'].append(path)
stop=set('a an and the of for with or in on to by from other not than including whether their thereof parts thereof all any except excluding provided articles thereof consisting containing'.split())
result=[]
for code,g in groups.items():
 label=g['label'] or g['labels'][0];terms=set(re.findall(r'[a-z]{3,}', ' '.join(g['labels']).lower()))-stop
 result.append([code,label,' '.join(sorted(terms))])
p=Path(__file__).resolve().parents[1]/'supabase/functions/customs-api/tariff-catalogue.mjs';p.write_text('// Official USITC export, fetched '+date+'. Standard merchandise headings 01–97; reserved chapter 77 excluded.\nexport const catalogue='+json.dumps(result,separators=(',',':'),ensure_ascii=False)+';\nexport const catalogueSource="https://hts.usitc.gov/reststop/exportList?from=0101&to=9706&format=JSON&styles=true";\n');print(len(result),p.stat().st_size)
