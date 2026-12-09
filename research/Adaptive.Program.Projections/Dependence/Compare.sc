// Joern (Apache-2.0): actual CPG / DDG analysis, not Pocket token guessing.
// See https://docs.joern.io/interpreter/ and https://docs.joern.io/cpgql/data-flow-steps/
import io.joern.dataflowengineoss.language.*
import io.shiftleft.semanticcpg.language.*
import java.nio.file.{Files, Paths}
@main def exec(inputPath: String, outFile: String) = {
  importCode(inputPath = inputPath, projectName = "pocket-dependence-probe")
  run.ossdataflow
  val lines = Seq("schema\t1", "engine\tjoern")
  val results = Seq("dependent", "independent").flatMap { name =>
    val source = cpg.method.nameExact(name).parameter.nameExact("input")
    val sink = cpg.method.nameExact(name).call.nameExact("emit").argument(1)
    val paths = sink.reachableByFlows(source).l
    Seq("method\t" + name + "\t" + paths.size) ++
      paths.take(4).map(p => "flow\t" + name + "\t" + p.elements.map(n =>
        n.lineNumber.getOrElse(-1).toString + ":" + n.code.replace("\\t"," ").replace("\\n"," ")).mkString(" -> "))
  }
  Files.writeString(Paths.get(outFile), (lines ++ results).mkString("\n") + "\n")
  println("Pocket Joern dependence probe saved to " + outFile)
}
