# Schema et apercu des tables plan_* de usine.sqlite (lecture seule)
import sqlite3
c = sqlite3.connect('file:C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/usine.sqlite?mode=ro', uri=True)
for n, s in c.execute("select name, sql from sqlite_master where name like 'plan%'"):
    print(n, '|', s)
for (t,) in c.execute("select name from sqlite_master where type='table' and name like 'plan%'").fetchall():
    print(t, c.execute('select count(*) from ' + t).fetchone()[0])
    for r in c.execute('select * from ' + t + ' limit 4'):
        print('   ', r)
