import numpy as np,heapq
h=np.load('work/h.npy')
def minimax(a,b,box):
    y0,y1,x0,x1=box;z=h[y0:y1,x0:x1];n=np.full(z.shape,-99.);q=[(-z[a[1]-y0,a[0]-x0],a[1]-y0,a[0]-x0)];n[q[0][1],q[0][2]]=-q[0][0]
    while q:
        c,y,x=heapq.heappop(q);c=-c
        if (x+x0,y+y0)==b: return c
        if c<n[y,x]: continue
        for dy,dx in((1,0),(-1,0),(0,1),(0,-1)):
            v,u=y+dy,x+dx
            if 0<=v<z.shape[0] and 0<=u<z.shape[1]:
                m=min(c,z[v,u])
                if m>n[v,u]: n[v,u]=m;heapq.heappush(q,(-m,v,u))
print('Jedediah to Mother Goose, highest walkable low point (m):',minimax((2440,1900),(2580,2130),(1850,2450,2150,2760)))
print('Codfish islet:',minimax((2650,2480),(2800,2540),(2400,2660,2550,2900)))
print('Paul Island:',minimax((950,1200),(700,1150),(600,1500,400,1100)))
print('Bull Island:',minimax((2100,3050),(2100,3400),(2900,3700,1500,3100)))
