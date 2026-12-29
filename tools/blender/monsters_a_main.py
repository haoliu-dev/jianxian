import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import monsters_a as A
for k in (A.ARGV or A.ALL): A.ALL[k]()
