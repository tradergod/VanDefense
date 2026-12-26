node balance.js .6 4 > a.txt & node balance.js .15 4 > b.txt & node balance.js .95 4 > c.txt & wait
paste <(cut -c1-16 a.txt) <(cut -c22-50 b.txt) <(cut -c22-50 a.txt) <(cut -c22-50 c.txt) | head -42 | sed 's/loss\/run/L/g;s/  */ /g'; tail -qn 2 a.txt b.txt c.txt
