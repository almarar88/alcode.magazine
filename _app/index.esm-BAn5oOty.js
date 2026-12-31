import{t as e}from"./index-DS3bH2x2.js";var t=e(),n=function(){return n=Object.assign||function(e){for(var t,n=1,r=arguments.length;n<r;n++)for(var i in t=arguments[n],t)Object.prototype.hasOwnProperty.call(t,i)&&(e[i]=t[i]);return e},n.apply(this,arguments)};function r(e,t){t===void 0&&(t={});var n=t.insertAt;if(e&&typeof document<`u`){var r=document.head||document.getElementsByTagName(`head`)[0],i=document.createElement(`style`);i.type=`text/css`,n===`top`&&r.firstChild?r.insertBefore(i,r.firstChild):r.appendChild(i),i.styleSheet?i.styleSheet.cssText=e:i.appendChild(document.createTextNode(e))}}r(`.button {\r
    padding-top: 14px;\r
    display: inline-block;\r
    font-family: Overpass, Roboto, SNFS, Segoe UI, Verdana, sans-serif;\r
    font-weight: 900;\r
    text-align: center;\r
    text-decoration: none;\r
    transition: all .1s ease;\r
    cursor: pointer;\r
    border: 2px solid;\r
    border-radius: 50px;\r
}\r
\r
.button--rounded {\r
    border-radius: 0px;\r
}\r
\r
.button--borderless {\r
    border-color: transparent !important;\r
}\r
\r
.button--primary {\r
    border-color: rgba(34, 45, 57, .25);\r
    background-color: transparent;\r
    color: #222d39;\r
}\r
\r
.button--primary:focus, .button--primary:hover {\r
    transition: all .1s ease;\r
    background-color: #e6e6e6\r
}\r
\r
.button--success {\r
    border-color: #82c11b;\r
    background-color: #82c11b;\r
    color: #fff;\r
}\r
\r
\r
.button--success:focus, .button--success:hover {\r
    transition: all .1s ease;\r
    background-color: #649415;\r
    border-color: #649415\r
}\r
\r
.button--secondary {\r
    color: #333;\r
    background-color: transparent;\r
    box-shadow: rgba(0, 0, 0, 0.15) 0px 0px 0px 1px inset;\r
}\r
\r
.button--small {\r
    font-size: 12px;\r
    padding: 10px 32px;\r
}\r
\r
.button--medium {\r
    font-size: 14px;\r
    padding: 11px 36px;\r
}\r
\r
.button--large {\r
    font-size: 16px;\r
    padding: 12px 40px;\r
}`);var i=function(e){var r=e.className,i=r===void 0?`primary`:r,a=e.rounded,o=a===void 0||a,s=e.backgroundColor,c=e.size,l=c===void 0?`large`:c,u=e.borderless,d=u!==void 0&&u,f=e.onClick,p=e.label,m=o?``:`button--rounded`;return(0,t.jsx)(`button`,n({type:`button`,className:[`button`,`button--${l}`,`button--${i}`,m,d].join(` `),style:s?{backgroundColor:s}:{},onClick:f},{children:p}))};export{i as Button};