# bash sheet.sh film.mp4 start step count out
L=$(for i in $(seq 0 $(($4-1))); do awk "BEGIN{printf \"%.3f \", $2+$i*$3}"; done); n=0; I=""; F=""; for t in $L; do I="$I -ss $t -i $1"; F="$F[$n:v]trim=end_frame=1,scale=200:-2,drawtext=fontfile='C\:/Windows/Fonts/arial.ttf':text='$t':fontsize=22:fontcolor=yellow:x=6:y=6,pad=204:ih[v$n];"; n=$((n+1)); done
P=""; for i in $(seq 0 $((n-1))); do P="$P[v$i]"; done; ffmpeg -loglevel error -y $I -filter_complex "$F${P}hstack=inputs=$n" -q:v 3 -frames:v 1 $5
