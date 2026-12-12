@testset "Genie API over HTTP" begin
    server = MyApp.start(; port = 0)
    url = "http://127.0.0.1:$(HTTP.port(server))"
    try
        for path in ("/api/stack", "/")
            response = HTTP.get(url * path; request_timeout = 30)
            @test response.status == 200
            @test startswith(HTTP.header(response, "Content-Type"), "application/json")
            @test HTTP.header(response, "X-Content-Type-Options") == "nosniff"
            @test HTTP.header(response, "Cache-Control") == "no-store"
            @test isempty(HTTP.header(response, "Server"))
            @test json_body(response) ==
                Dict("frontend" => "React", "backend" => "Julia")
        end

        response = HTTP.get(url * "/api/stack", ["Origin" => "https://example.com"]; request_timeout = 30)
        @test response.status == 200
        @test !HTTP.hasheader(response, "Access-Control-Allow-Origin")

        response = HTTP.get(url * "/api/missing"; status_exception = false, request_timeout = 30)
        @test response.status == 404
        @test json_body(response) == Dict("error" => "Not found")

        response = HTTP.head(url * "/api/stack"; request_timeout = 30)
        @test response.status == 200
        @test isempty(response.body)

        for method in ("POST", "OPTIONS")
            response = HTTP.request(method, url * "/api/stack"; status_exception = false, request_timeout = 30)
            @test response.status == 405
            @test HTTP.header(response, "Allow") == "GET, HEAD"
        end

        for (size, status) in ((1024, 405), (1025, 413))
            response = HTTP.post(url * "/api/stack", [], repeat("x", size);
                status_exception = false, request_timeout = 30)
            @test response.status == status
        end
    finally
        close(server)
    end
end
