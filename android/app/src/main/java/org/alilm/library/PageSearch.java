package org.alilm.library;

import java.text.Normalizer;
import java.util.LinkedHashSet;
import java.util.Set;

final class PageSearch {
  static final int BITS=32768;
  static String norm(String s){
    String n=Normalizer.normalize(s,Normalizer.Form.NFKD).replace('ي','ی').replace('ى','ی').replace('ك','ک');
    StringBuilder out=new StringBuilder();
    for(int i=0;i<n.length();i++){char c=n.charAt(i);if(c>=0x0600&&c<=0x06ff&&c!='ـ'&&Character.isLetter(c))out.append(c);}
    return out.toString();
  }
  static Set<Integer> slots(String q){
    if(q.length()>80)throw new IllegalArgumentException();
    Set<Integer> result=new LinkedHashSet<>();
    for(String raw:q.trim().split("\\s+")){
      String t=norm(raw);if(t.isEmpty())continue;
      if(t.length()<3)throw new IllegalArgumentException();
      int n=Math.min(4,t.length());
      for(int i=0;i+n<=t.length();i++){
        int h=0x811c9dc5;
        for(int j=i;j<i+n;j++)h=(h^t.charAt(j))*16777619;
        int step=((h^(h>>>16))*0x85ebca6b)|1;
        for(int k=0;k<3;k++)result.add((h+k*step)&(BITS-1));
      }
    }
    if(result.isEmpty())throw new IllegalArgumentException();
    return result;
  }
  static boolean matches(byte[] mask,Set<Integer> query){
    if(mask.length!=BITS/8)throw new IllegalArgumentException("Invalid page index");
    for(int bit:query)if((mask[bit>>>3]&(1<<(bit&7)))==0)return false;
    return true;
  }
}
