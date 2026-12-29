pipeline {
    agent any

    parameters {
        booleanParam(
            name: 'DEPLOY_TO_EC2',
            defaultValue: false,
            description: 'Check this when EC2 is running to deploy updated images from ECR'
        )
        booleanParam(
            name: 'BUILD_ALL',
            defaultValue: false,
            description: 'Check to force rebuild all 11 services (otherwise only changed services build)'
        )
        string(
            name: 'EC2_HOST',
            defaultValue: '16.170.248.113',
            description: 'EC2 Public IPv4 address'
        )
        string(
            name: 'EC2_USER',
            defaultValue: 'ubuntu',
            description: 'EC2 SSH username (ubuntu or ec2-user)'
        )
    }

    tools {
        jdk 'JDK-21'
        maven 'Maven-3.9.12'
    }

    environment {
        AWS_REGION   = 'eu-north-1'
        ECR_REGISTRY = '116429398202.dkr.ecr.eu-north-1.amazonaws.com'
        IMAGE_TAG    = "${env.BUILD_NUMBER}"
        ALL_SERVICES = 'eureka-server,api-gateway,authentication-service,user-management-service,resume-management-service,job-description-service,ai-screening-service,candidate-ranking-service,interview-scheduling-service,notification-service,recruiter-chat-service'
    }

    stages {
        stage('1. Checkout') {
            steps {
                checkout scm
                script {
                    if (params.BUILD_ALL) {
                        env.TARGET_SERVICES = env.ALL_SERVICES
                        echo "BUILD_ALL=true -> Building all 11 services."
                    } else {
                        def diffCmd = 'git diff --name-only HEAD~1 HEAD'
                        def changedFiles = isUnix()
                            ? sh(script: "${diffCmd} || true", returnStdout: true).trim()
                            : bat(script: "@${diffCmd} 2>nul || exit /b 0", returnStdout: true).trim()

                        def lines = changedFiles ? changedFiles.split(/\r?\n/).collect { it.trim() }.findAll { it } : []
                        if (!lines || lines.any { it == 'pom.xml' }) {
                            env.TARGET_SERVICES = env.ALL_SERVICES
                            echo "Root pom.xml changed (or no diff) -> Building all 11 services."
                        } else {
                            def allList = env.ALL_SERVICES.split(',') as List
                            def matched = allList.findAll { svc -> lines.any { it.startsWith("${svc}/") } }
                            env.TARGET_SERVICES = matched.join(',')
                            echo "Changed services detected: ${env.TARGET_SERVICES ?: 'NONE (skipping Maven & Docker)'}"
                        }
                    }
                }
            }
        }

        stage('2. Maven Build & Test') {
            when {
                expression { env.TARGET_SERVICES?.trim() }
            }
            steps {
                script {
                    if (isUnix()) {
                        sh "mvn -B clean test -pl ${env.TARGET_SERVICES} -am -Dmaven.compiler.proc=full"
                    } else {
                        bat "mvn -B clean test -pl ${env.TARGET_SERVICES} -am -Dmaven.compiler.proc=full"
                    }
                }
            }
        }

        stage('3. Maven Package JAR') {
            when {
                expression { env.TARGET_SERVICES?.trim() }
            }
            steps {
                script {
                    if (isUnix()) {
                        sh "mvn -B package -DskipTests -pl ${env.TARGET_SERVICES} -am -Dmaven.compiler.proc=full"
                    } else {
                        bat "mvn -B package -DskipTests -pl ${env.TARGET_SERVICES} -am -Dmaven.compiler.proc=full"
                    }
                }
            }
        }

        stage('4. Docker Build & Push to ECR') {
            when {
                expression { env.TARGET_SERVICES?.trim() }
            }
            steps {
                withCredentials([
                    string(credentialsId: 'aws-access-key-id', variable: 'AWS_ACCESS_KEY_ID'),
                    string(credentialsId: 'aws-secret-access-key', variable: 'AWS_SECRET_ACCESS_KEY')
                ]) {
                    script {
                        if (isUnix()) {
                            sh '''
                                aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_REGISTRY}

                                for svc in $(echo "${TARGET_SERVICES}" | tr ',' ' '); do
                                    REPO="${ECR_REGISTRY}/talentiq/${svc}"
                                    echo "Building ${REPO}:${IMAGE_TAG}..."
                                    docker build -t "${REPO}:${IMAGE_TAG}" -t "${REPO}:latest" "./${svc}"
                                    docker push "${REPO}:${IMAGE_TAG}"
                                    docker push "${REPO}:latest"
                                done
                            '''
                        } else {
                            powershell '''
                                $ErrorActionPreference = "Stop"
                                $dockerCfg = "$env:WORKSPACE\\.docker-ci"
                                New-Item -ItemType Directory -Force -Path $dockerCfg | Out-Null
                                '{}' | Set-Content -Path "$dockerCfg\\config.json" -Encoding Ascii
                                $env:DOCKER_CONFIG = $dockerCfg

                                try {
                                    cmd /c "aws ecr get-login-password --region %AWS_REGION% | docker login --username AWS --password-stdin %ECR_REGISTRY%"
                                    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                    Write-Host "ECR login succeeded!"

                                    $services = $env:TARGET_SERVICES -split ','

                                    function Push-WithRetry($imageRef) {
                                        for ($attempt = 1; $attempt -le 3; $attempt++) {
                                            docker push $imageRef
                                            if ($LASTEXITCODE -eq 0) { return }
                                            Write-Warning "Push failed for $imageRef (attempt $attempt/3). Retrying in 5s..."
                                            Start-Sleep -Seconds 5
                                        }
                                        throw "Failed to push $imageRef after 3 attempts"
                                    }

                                    foreach ($svc in $services) {
                                        $repo = "$env:ECR_REGISTRY/talentiq/$svc"
                                        Write-Host "Building ${repo}:$env:IMAGE_TAG..."
                                        docker build -t "${repo}:$env:IMAGE_TAG" -t "${repo}:latest" "./$svc"
                                        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
                                        Push-WithRetry "${repo}:$env:IMAGE_TAG"
                                        Push-WithRetry "${repo}:latest"
                                    }
                                } finally {
                                    Remove-Item -Recurse -Force $dockerCfg -ErrorAction SilentlyContinue
                                }
                            '''
                        }
                    }
                }
            }
        }

        stage('5. Deploy to EC2') {
            when {
                expression { params.DEPLOY_TO_EC2 == true }
            }
            steps {
                withCredentials([
                    file(credentialsId: 'ec2-ssh-key', variable: 'EC2_PEM_FILE')
                ]) {
                    script {
                        def ec2User = params.EC2_USER?.trim() ? params.EC2_USER.trim() : 'ubuntu'
                        def ec2Host = params.EC2_HOST?.trim() ? params.EC2_HOST.trim() : '16.170.248.113'
                        if (isUnix()) {
                            sh """
                                chmod 600 "\${EC2_PEM_FILE}"
                                ssh -i "\${EC2_PEM_FILE}" -o StrictHostKeyChecking=no ${ec2User}@${ec2Host} "
                                    (cd ~/AI_Screeming 2>/dev/null || cd ~/AI-Screening-Distributed-System) &&
                                    git pull origin master &&
                                    aws ecr get-login-password --region \${AWS_REGION} | docker login --username AWS --password-stdin \${ECR_REGISTRY} &&
                                    docker compose pull &&
                                    docker compose up -d --remove-orphans &&
                                    docker image prune -f
                                "
                            """
                        } else {
                            powershell """
                                \$ErrorActionPreference = 'Continue'
                                \$pemCopy = "\$env:WORKSPACE\\.ec2-key.pem"
                                Copy-Item -Force "\$env:EC2_PEM_FILE" \$pemCopy
                                \$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
                                icacls \$pemCopy /inheritance:r /grant:r "\${currentUser}:(R)" | Out-Null

                                try {
                                    \$appDir = (ssh -i \$pemCopy -o StrictHostKeyChecking=no -o LogLevel=ERROR ${ec2User}@${ec2Host} 'f=\$(find "\$HOME" -maxdepth 3 -name "docker-compose.yml" 2>/dev/null | head -n 1); if [ -n "\$f" ]; then dirname "\$f"; else git clone https://github.com/Priyanshujaiswal1024/AI-Screening-Distributed-System.git "\$HOME/AI-Screening-Distributed-System" >/dev/null 2>&1 && echo "\$HOME/AI-Screening-Distributed-System"; fi').Trim()
                                    if (\$LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(\$appDir)) { throw "Failed to locate app directory on EC2" }
                                    Write-Host "Deploying in EC2 directory: \$appDir"

                                    scp -i \$pemCopy -o StrictHostKeyChecking=no -o LogLevel=ERROR docker-compose.yml "${ec2User}@${ec2Host}:\${appDir}/docker-compose.yml"
                                    if (\$LASTEXITCODE -ne 0) { exit \$LASTEXITCODE }

                                    ssh -i \$pemCopy -o StrictHostKeyChecking=no -o LogLevel=ERROR ${ec2User}@${ec2Host} "cd '\$appDir' && aws ecr get-login-password --region \$env:AWS_REGION | docker login --username AWS --password-stdin \$env:ECR_REGISTRY && docker compose pull && docker compose up -d --remove-orphans && docker image prune -f"
                                    if (\$LASTEXITCODE -ne 0) { exit \$LASTEXITCODE }
                                } finally {
                                    Remove-Item -Force \$pemCopy -ErrorAction SilentlyContinue
                                }
                            """
                        }
                    }
                }
            }
        }
    }

    post {
        success {
            echo "CI/CD Pipeline passed! Images pushed to ECR with tag ${IMAGE_TAG}."
        }
        failure {
            echo "CI/CD Pipeline failed! Check console logs."
        }
        always {
            script {
                if (isUnix()) {
                    sh 'docker image prune -f || true'
                } else {
                    bat 'docker image prune -f || exit /b 0'
                }
            }
        }
    }
}
