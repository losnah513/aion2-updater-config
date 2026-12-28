"""Use page 3 for understanding but preserve account panel 3 in the native bridge."""
def patch(s):
    def once(a,b):
        nonlocal s
        assert s.count(a)==1,a
        s=s.replace(a,b)
    once("navs=['알림','아르카나','데바니온']", "navs=['알림','아르카나','데바니온','이해도']")
    once('accountOpen?3:page','accountOpen?3:page===3?4:page')
    once('if(page)info.textContent=navs[page];',"if(page)info.textContent=page===3?'이해도 시뮬레이터':navs[page];")
    once('</style><body>',"""#app nav .tabIcon3:before{content:'';background:currentColor!important;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cellipse cx='6' cy='13' rx='3' ry='4'/%3E%3Cellipse cx='12' cy='7' rx='3' ry='4'/%3E%3Cellipse cx='20' cy='7' rx='3' ry='4'/%3E%3Cellipse cx='26' cy='13' rx='3' ry='4'/%3E%3Cpath d='M16 13C11 13 3 24 7 27C10 30 14 27 16 27S22 30 25 27C29 24 21 13 16 13Z'/%3E%3C/svg%3E") center/contain no-repeat}
#app nav .on .tabIcon3:before{filter:brightness(0) invert(1);line-height:29px}
@container device (width < 380px){#app nav{gap:2px}#app nav .tabIcon{width:50px}#kjTools{font-size:11px;letter-spacing:-.07em}}
</style><body>""")
    return s
